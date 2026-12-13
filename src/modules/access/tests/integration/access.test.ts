/**
 * @module
 * The authorization model's STORAGE, against the in-memory Mongo `setupTestDb` wires up — the
 * module's own writers (`../../services/`, `../../repository.ts`) and the invariants they enforce.
 *
 * The suite in `tests/cross-cutting/authorization-conformance.test.ts` proves the two backends
 * decide the same way. This one proves the thing those decisions are read FROM can be written,
 * edited and refused correctly, which is a different question. `tests/integration/access.test.ts`
 * is the system-level companion: seeding the full demo model and the cross-module invariant that a
 * role lives nowhere but this collection.
 *
 * Every refusal here is an invariant somebody learned the expensive way. A model whose invariants
 * are documented is a model whose invariants drift: the check that is not executed is the check
 * that is not true.
 */

import { setupTestDb } from '@tests/setup-test-db';
import {
    accessService,
    AccessInvariantError,
    assertCanGrant,
    DEPLOYMENT_TENANT_SLUG
} from '../../services';
import { membershipRepository } from '../../repository';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { permissionsOfRole } from '@kernel/permissions';
import * as auditPort from '@infrastructure/observability/audit';
import { observePort } from '@tests/ports';
import { withTransaction } from '@infrastructure/runtime/database';
import { testCallerContext, callerContextAs } from '@tests/callers';
import { accessAuditActions } from '../../audit';
import { membershipModel, seedMembership } from '../factories';

/* Replaced, not spied on — see `tests/support/ports.ts` for why. */
jest.mock('@infrastructure/observability/audit', () =>
    jest.requireActual<typeof import('@tests/ports')>('@tests/ports').auditPortMock()
);

setupTestDb();
afterEach(() => jest.restoreAllMocks());

describe('the preset roles', () => {
    /**
     * No seeding, no editing: a role's permissions live in `shared/rules/authorization-roles.generated.yaml`
     * alone — `kernel/permissions.ts` reads them at import, there is no database row to seed or
     * to edit. `tests/cross-cutting/authorization-conformance.test.ts` is where the YAML itself
     * gets exercised; this file is membership storage only.
     */
    it('resolve straight from the shared file, with no database involved', () => {
        expect(permissionsOfRole('support')).toEqual(expect.any(Array));
    });
});

describe('membership across tenants', () => {
    it('lets one person hold a different role in each of two sites', async () => {
        // The requirement the boolean could not express, and the reason this collection exists.
        const north = await accessService.ensureTenant('north', 'North');
        const south = await accessService.ensureTenant('south', 'South');

        await seedMembership('person-1', String(north._id), 'tenant', 'admin');
        await seedMembership('person-1', String(south._id), 'tenant', 'editor');

        const held = await accessService.membershipsOf('person-1');

        expect(
            held
                .map((one) => ({ tenantId: one.tenantId, role: one.role }))
                .toSorted((a, b) => a.role.localeCompare(b.role))
        ).toEqual([
            { tenantId: String(north._id), role: 'admin' },
            { tenantId: String(south._id), role: 'editor' }
        ]);
    });

    it('holds one role per person per place, so a reassignment replaces rather than adds', async () => {
        const site = await accessService.ensureTenant('default', 'Default');

        await seedMembership('person-1', String(site._id), 'tenant', 'support');
        await seedMembership('person-1', String(site._id), 'tenant', 'manager');

        const held = await accessService.membershipsOf('person-1');

        /**
         * Two rows would not be a wider grant; they would be two answers to "what may they do
         * here", and the resolver would have to pick one.
         */
        expect(held).toHaveLength(1);
        expect(held[0].role).toBe('manager');
    });

    it('separates the two scopes, so one person can run a site and operate the installation', async () => {
        const site = await accessService.ensureTenant('default', 'Default');

        await seedMembership('person-1', String(site._id), 'tenant', 'admin');
        await seedMembership('person-1', null, 'platform', 'operator');

        const held = await accessService.membershipsOf('person-1');

        expect(held.map((one) => one.scope).toSorted()).toEqual(['platform', 'tenant']);
    });
});

describe('the invariants', () => {
    it('refuses a role nothing declares', async () => {
        const site = await accessService.ensureTenant('default', 'Default');

        // A member with a role nothing defines can do nothing and looks like a member who can.
        await expect(
            accessService.assignRole(
                'person-1',
                String(site._id),
                'tenant',
                'archivist',
                permissionsOfRole('admin')
            )
        ).rejects.toThrow(AccessInvariantError);
    });

    it('refuses a granter who does not hold assign:Role', async () => {
        const site = await accessService.ensureTenant('default', 'Default');

        /**
         * The single most common way these systems fail: a role editor that lets a support agent
         * hand out roles without the one permission that allows it.
         */
        await expect(
            accessService.assignRole('person-1', String(site._id), 'tenant', 'admin', ['read:Task'])
        ).rejects.toThrow(/privilege-escalation/);
    });

    it('lets a holder of assign:Role grant an assignable tenant role', async () => {
        const site = await accessService.ensureTenant('default', 'Default');
        /**
         * A role's keys are a pure YAML lookup now — no membership or tenant involved in reading
         * what `admin` holds, only in who holds it.
         */
        const granter = permissionsOfRole('admin');

        await accessService.assignRole('person-1', String(site._id), 'tenant', 'manager', granter);

        expect(await accessService.rolesOf('person-1', String(site._id))).toEqual({
            tenant: 'manager',
            platform: null
        });
    });

    it('removes even the last member who can administer a site, leaving it with none', async () => {
        const site = await accessService.ensureTenant('default', 'Default');
        await seedMembership('only-owner', String(site._id), 'tenant', 'admin');

        await accessService.revokeRole(
            'only-owner',
            String(site._id),
            'tenant',
            callerContextAs('admin')
        );

        expect(await accessService.rolesOf('only-owner', String(site._id))).toEqual({
            tenant: null,
            platform: null
        });
    });

    it('refuses a revoke by a caller who does not hold assign:Role, audited as a failure', async () => {
        const site = await accessService.ensureTenant('default', 'Default');
        await seedMembership('target', String(site._id), 'tenant', 'manager');
        const auditSpy = observePort(auditPort.emitAuditEvent);

        // A moderator holds many keys, but not the one permission that protects people.
        await expect(
            accessService.revokeRole(
                'target',
                String(site._id),
                'tenant',
                callerContextAs('moderator')
            )
        ).rejects.toThrow(AccessInvariantError);

        expect(await accessService.rolesOf('target', String(site._id))).toEqual({
            tenant: 'manager',
            platform: null
        });
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accessAuditActions.ROLE_REVOKED,
                outcome: 'failure',
                targetId: 'target'
            })
        );
    });

    it('refuses a revoke by an anonymous caller too', async () => {
        const site = await accessService.ensureTenant('default', 'Default');
        await seedMembership('target', String(site._id), 'tenant', 'manager');

        await expect(
            accessService.revokeRole('target', String(site._id), 'tenant', testCallerContext)
        ).rejects.toThrow(AccessInvariantError);
    });

    it('refuses a grant whose granter is an empty key set: omitting the check is not an option', async () => {
        const site = await accessService.ensureTenant('default', 'Default');

        await expect(
            accessService.assignRole('person-1', String(site._id), 'tenant', 'manager', [])
        ).rejects.toThrow(/does not hold assign:Role/);
        expect(await accessService.membershipIn('person-1', String(site._id), 'tenant')).toBeNull();
    });

    it('surfaces a rejecting delete instead of losing it silently', async () => {
        const site = await accessService.ensureTenant('default', 'Default');
        await seedMembership('owner-a', String(site._id), 'tenant', 'admin');
        await seedMembership('owner-b', String(site._id), 'tenant', 'admin');
        const failure = new Error('mongo is down');
        const spy = jest.spyOn(membershipRepository, 'deleteById').mockRejectedValue(failure);

        /**
         * Before this fix the delete was fired with `void` and never awaited — a rejection here
         * vanished as an unhandled rejection instead of reaching the caller.
         */
        await expect(
            accessService.revokeRole(
                'owner-a',
                String(site._id),
                'tenant',
                callerContextAs('admin')
            )
        ).rejects.toThrow('mongo is down');

        spy.mockRestore();
    });

    /**
     * `deleteRole` and the editable per-tenant role it operated on are gone — presets are the
     * sole authority now, defined in `shared/rules/authorization-roles.generated.yaml` alone, and nothing
     * deletes a preset at runtime.
     */
});

describe('bootstrapAccess', () => {
    it('creates the site, with no accounts — the presets need no seeding step', async () => {
        const tenant = await accessService.bootstrapAccess('Default');

        expect(tenant.slug).toBe(DEPLOYMENT_TENANT_SLUG);
        /**
         * Any id will do: bootstrapping the site alone grants nobody a role, seeded or not — the
         * demo's own accounts are `tests/integration/access.test.ts`'s concern, not this module's.
         */
        expect(await accessService.membershipsOf('nobody-yet')).toEqual([]);
    });

    it('is idempotent, and keeps the id a first insert set', async () => {
        const first = await accessService.bootstrapAccess('Default');
        const second = await accessService.bootstrapAccess('A different name');

        expect(String(second._id)).toBe(String(first._id));
        expect(second.name).toBe('Default');
    });
});

describe('a role lives in exactly one place, the membership row', () => {
    it('an account with no membership resolves to no role, not a guess', async () => {
        // `ensureTenant` alone, no `assignRole` — nobody has ever been placed here.
        const site = await accessService.ensureTenant('nomembers', 'No Members');

        const roles = await accessService.rolesOf('never-granted', String(site._id));

        expect(roles.tenant).toBeNull();
        expect(roles.platform).toBeNull();
    });

    it.each(['customer', 'unverified', 'guest'])(
        'assignRole refuses %s: an audience is computed, never granted',
        async (audience) => {
            const site = await accessService.ensureTenant('default', 'Default');

            await expect(
                accessService.assignRole(
                    'person-1',
                    String(site._id),
                    'tenant',
                    audience,
                    permissionsOfRole('admin')
                )
            ).rejects.toThrow(AccessInvariantError);
            expect(
                await accessService.membershipIn('person-1', String(site._id), 'tenant')
            ).toBeNull();
        }
    );
});

describe('auditing a role change', () => {
    it('records a successful grant, naming the actor, the target and the role', async () => {
        const site = await accessService.ensureTenant('default', 'Default');
        const admin = callerContextAs('admin', 'admin-1');
        const auditSpy = observePort(auditPort.emitAuditEvent);

        await accessService.assignRole(
            'target-user',
            String(site._id),
            'tenant',
            'manager',
            permissionsOfRole('admin'),
            admin
        );

        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accessAuditActions.ROLE_ASSIGNED,
                outcome: 'success',
                actorUserId: 'admin-1',
                targetType: 'user',
                targetId: 'target-user',
                metadata: expect.objectContaining({ role: 'manager' })
            })
        );
    });

    it('records a refused escalation as a failure, not silence', async () => {
        const site = await accessService.ensureTenant('default', 'Default');
        const auditSpy = observePort(auditPort.emitAuditEvent);

        await expect(
            accessService.assignRole(
                'target-user',
                String(site._id),
                'tenant',
                'admin',
                ['read:Task'],
                testCallerContext
            )
        ).rejects.toThrow(AccessInvariantError);

        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accessAuditActions.ROLE_ASSIGNED,
                outcome: 'failure',
                targetId: 'target-user'
            })
        );
    });

    it('records a revoke', async () => {
        const site = await accessService.ensureTenant('default', 'Default');
        await seedMembership('owner-a', String(site._id), 'tenant', 'admin');
        await seedMembership('owner-b', String(site._id), 'tenant', 'admin');
        const auditSpy = observePort(auditPort.emitAuditEvent);

        await accessService.revokeRole(
            'owner-a',
            String(site._id),
            'tenant',
            callerContextAs('admin')
        );

        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accessAuditActions.ROLE_REVOKED,
                outcome: 'success',
                targetId: 'owner-a',
                metadata: expect.objectContaining({ role: 'admin' })
            })
        );
    });

    it('audits nothing when no caller context is given — a self-service or system caller', async () => {
        const site = await accessService.ensureTenant('default', 'Default');
        const auditSpy = observePort(auditPort.emitAuditEvent);

        await accessService.assignRole(
            'target-user',
            String(site._id),
            'tenant',
            'manager',
            permissionsOfRole('admin')
        );

        expect(auditSpy).not.toHaveBeenCalled();
    });
});

describe('assignRole inside a caller transaction', () => {
    it('audits no success of its own, leaving that to the caller once it has committed', async () => {
        const site = await accessService.ensureTenant('default', 'Default');
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const context = callerContextAs('admin');

        await withTransaction((session) =>
            accessService.assignRole(
                'in-tx',
                String(site._id),
                'tenant',
                'manager',
                permissionsOfRole('admin'),
                context,
                session
            )
        );
        expect(auditSpy).not.toHaveBeenCalled();

        accessService.auditRoleAssigned(context, 'in-tx', 'Manager', String(site._id), 'tenant');
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accessAuditActions.ROLE_ASSIGNED,
                outcome: 'success',
                targetId: 'in-tx',
                metadata: { role: 'manager', tenantId: String(site._id), scope: 'tenant' }
            })
        );
    });

    it('rolls its membership back with the transaction', async () => {
        const site = await accessService.ensureTenant('default', 'Default');

        await expect(
            withTransaction((session) =>
                accessService
                    .assignRole(
                        'rolled-back',
                        String(site._id),
                        'tenant',
                        'manager',
                        permissionsOfRole('admin'),
                        undefined,
                        session
                    )
                    .then(() => {
                        throw new Error('a later write failed');
                    })
            )
        ).rejects.toThrow('a later write failed');

        expect(await accessService.membershipsOf('rolled-back')).toEqual([]);
    });
});

describe('grantRefusalAudited', () => {
    it('audits a refused grant as a failure, with no target when the account does not exist yet', () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);

        const refusal = accessService.grantRefusalAudited(
            'tenant',
            'admin',
            ['read:Task'],
            callerContextAs('moderator')
        );

        expect(refusal?.kind).toBe('not_granter');
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accessAuditActions.ROLE_ASSIGNED,
                outcome: 'failure',
                metadata: expect.objectContaining({ role: 'admin' })
            })
        );
    });

    it('says a granter without assign:Role is refused before the role name is judged', () => {
        const refusal = accessService.grantRefusalAudited(
            'tenant',
            'no-such-role',
            ['read:Task'],
            callerContextAs('moderator')
        );

        expect(refusal?.kind).toBe('not_granter');
    });

    it.each(['no-such-role', 'customer', 'guest'])(
        'calls %s an unknown role for a granter who may assign',
        (role) => {
            const refusal = accessService.grantRefusalAudited(
                'tenant',
                role,
                permissionsOfRole('admin'),
                callerContextAs('admin')
            );

            expect(refusal?.kind).toBe('unknown_role');
        }
    );

    it('audits nothing for a grant that would be accepted', () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);

        const refusal = accessService.grantRefusalAudited(
            'tenant',
            'manager',
            permissionsOfRole('admin'),
            callerContextAs('admin')
        );

        expect(refusal).toBeUndefined();
        expect(auditSpy).not.toHaveBeenCalled();
    });
});

describe('eraseMemberships', () => {
    it('removes every membership one person holds, and nobody else’s', async () => {
        const site = await accessService.ensureTenant('default', 'Default');
        await seedMembership('erased', String(site._id), 'tenant', 'admin');
        await seedMembership('erased', null, 'platform', 'operator');
        await seedMembership('bystander', String(site._id), 'tenant', 'editor');

        await withTransaction((session) => accessService.eraseMemberships('erased', session));

        expect(await accessService.membershipsOf('erased')).toEqual([]);
        expect(await accessService.membershipsOf('bystander')).toHaveLength(1);
    });

    it('is undone with the transaction it joined', async () => {
        const site = await accessService.ensureTenant('default', 'Default');
        await seedMembership('kept', String(site._id), 'tenant', 'admin');

        await expect(
            withTransaction((session) =>
                accessService.eraseMemberships('kept', session).then(() => {
                    throw new Error('a later step failed');
                })
            )
        ).rejects.toThrow('a later step failed');

        expect(await accessService.membershipsOf('kept')).toHaveLength(1);
    });
});

describe('assertCanGrant', () => {
    it('resolves without writing anything, for a grant that would succeed', () => {
        const granter = permissionsOfRole('admin');

        expect(() => assertCanGrant('tenant', 'manager', granter)).not.toThrow();
    });

    it('throws the same refusal assignRole would, synchronously rather than as a rejection', () => {
        expect(() => assertCanGrant('tenant', 'admin', ['read:Task'])).toThrow(
            /privilege-escalation/
        );
    });
});

describe('rolesOfMany', () => {
    it('batch-resolves the tenant role for a set of people in one query', async () => {
        const site = await accessService.ensureTenant('default', 'Default');
        await seedMembership('person-1', String(site._id), 'tenant', 'manager');
        await seedMembership('person-2', String(site._id), 'tenant', 'editor');

        const roles = await accessService.rolesOfMany(
            ['person-1', 'person-2', 'nobody'],
            String(site._id)
        );

        expect(roles.get('person-1')).toBe('manager');
        expect(roles.get('person-2')).toBe('editor');
        expect(roles.has('nobody')).toBe(false);
    });

    it('answers an empty map for an empty page, with no query at all', async () => {
        expect(await accessService.rolesOfMany([], DEPLOYMENT_TENANT_ID)).toEqual(new Map());
    });
});

/** One member per role in the site, as ids named for their role; returns the site's id. */
const seedTeam = async (): Promise<string> => {
    const site = await accessService.ensureTenant('default', 'Default');
    const siteId = String(site._id);
    await seedMembership('moderator-1', siteId, 'tenant', 'moderator');
    await seedMembership('manager-1', siteId, 'tenant', 'manager');
    await seedMembership('admin-1', siteId, 'tenant', 'admin');
    await seedMembership('support-1', siteId, 'tenant', 'support');
    return siteId;
};

describe('membersHolding', () => {
    it('returns the roles that list the set, and the administrators who list everything', async () => {
        const site = await seedTeam();

        const members = await accessService.membersHolding(site, ['UserBanning']);

        expect(members.toSorted()).toEqual(['admin-1', 'moderator-1']);
    });

    it('finds a role by any of the sets named, listed once', async () => {
        const site = await seedTeam();

        const members = await accessService.membersHolding(site, [
            'UserBanning',
            'WebhookManagement'
        ]);

        expect(members.toSorted()).toEqual(['admin-1', 'manager-1', 'moderator-1']);
    });

    it('means administrators only for an empty list of sets', async () => {
        const site = await seedTeam();

        await expect(accessService.membersHolding(site, [])).resolves.toEqual(['admin-1']);
    });

    it('does not reach into another site', async () => {
        const site = await seedTeam();
        await seedMembership('elsewhere-1', 'another-site', 'tenant', 'moderator');

        const members = await accessService.membersHolding(site, ['UserBanning']);

        expect(members).not.toContain('elsewhere-1');
    });
});

describe('a user id in either spelling', () => {
    /** A real hex id with letters in it, and the same id typed in capitals. */
    const LOWER = 'a1b2c3d4e5f6a7b8c9d0e1f2';
    const TYPED = LOWER.toUpperCase();

    it('is stored in the lower-case spelling, one row for both', async () => {
        await seedMembership(TYPED, DEPLOYMENT_TENANT_ID, 'tenant', 'support');
        await seedMembership(LOWER, DEPLOYMENT_TENANT_ID, 'tenant', 'support');

        const rows = await membershipModel.find().lean();

        expect(TYPED).not.toBe(LOWER);
        expect(rows.map((row) => row.userId)).toEqual([LOWER]);
        const found = await membershipRepository.findByUserId(LOWER);
        expect(found.map((row) => row.userId)).toEqual([LOWER]);
    });

    it('is found by either spelling, one at a time and in a batch', async () => {
        await seedMembership(LOWER, DEPLOYMENT_TENANT_ID, 'tenant', 'support');

        expect(await accessService.rolesOf(TYPED, DEPLOYMENT_TENANT_ID)).toEqual({
            tenant: 'support',
            platform: null
        });
        expect(await accessService.holdsStaffRole(TYPED)).toBe(true);
        expect(await accessService.staffHoldersAmong([TYPED])).toEqual(new Set([LOWER]));
        const batch = await accessService.rolesOfMany([TYPED], DEPLOYMENT_TENANT_ID);
        expect(batch.get(LOWER)).toBe('support');
    });

    it('is taken away by either spelling', async () => {
        await seedMembership(LOWER, DEPLOYMENT_TENANT_ID, 'tenant', 'support');
        await accessService.revokeRole(
            TYPED,
            DEPLOYMENT_TENANT_ID,
            'tenant',
            callerContextAs('admin')
        );
        const afterRevoke = await accessService.membershipsOf(LOWER);
        await seedMembership(LOWER, DEPLOYMENT_TENANT_ID, 'tenant', 'support');

        await withTransaction((session) => accessService.eraseMemberships(TYPED, session));

        expect(afterRevoke).toEqual([]);
        expect(await accessService.membershipsOf(LOWER)).toEqual([]);
    });
});
