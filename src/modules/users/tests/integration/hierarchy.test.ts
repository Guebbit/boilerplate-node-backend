/**
 * @module
 * Who may change whom, through `userService` — the refusals an admin write owes after the
 * route's own key: the protection of an account that holds a staff role (only a holder of
 * `assign:Role` may change one, the caller's own included), and the same key for the role door.
 *
 * Driven through the service rather than the route so each cell names the caller's role and what
 * the account holds; the route-level matrix is the cross-cutting account-protection suite.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { observePort } from '@tests/ports';
import { callerContextAs } from '@tests/callers';
import * as auditPort from '@infrastructure/observability/audit';
import { accessService } from '@modules/access';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import type { ResponseReject } from '@infrastructure/http/response';
import { userService } from '@modules/users/services';
import { createUser, userRepository } from '@modules/users/tests/factories';
import { membershipModel, seedMembership } from '@modules/access/tests/factories';

// The audit port is replaced, not spied on — see `tests/support/ports.ts`.
jest.mock('@infrastructure/observability/audit', () =>
    jest.requireActual<typeof import('@tests/ports')>('@tests/ports').auditPortMock()
);

setupTestDb();

/** Creates an account holding `role` in the tenant, with a distinct address per call. */
const accountHolding = (role: string, name = role) =>
    createUser({ email: `${name}@owner.test`, username: name }, role);

/** What the stored account says now — a refusal must leave it exactly as it was. */
const stored = (id: string) => userRepository.findById(id);

/** The stored `active` flag. */
const activeOf = (id: string) => stored(id).then((user) => user?.active);

/** The stored username. */
const usernameOf = (id: string) => stored(id).then((user) => user?.username);

/** The tenant role the account holds now. */
const heldRole = (id: string) =>
    accessService.rolesOf(id, DEPLOYMENT_TENANT_ID).then(({ tenant }) => tenant);

/** The refusal's first error code, for a result that must be one. */
const refusalCode = (result: { success: boolean }): string | undefined => {
    expect(result.success).toBe(false);
    return (result as ResponseReject).errors[0]?.code;
};

describe('activate and deactivate', () => {
    it('lets a moderator deactivate and an admin activate', async () => {
        const target = await accountHolding('customer');

        const deactivated = await userService.deactivate(target.id, callerContextAs('moderator'));
        const wasActive = await activeOf(target.id);
        const activated = await userService.activate(target.id, callerContextAs('admin'));

        expect(deactivated.success).toBe(true);
        expect(wasActive).toBe(false);
        expect(activated.success).toBe(true);
        expect(await activeOf(target.id)).toBe(true);
    });

    it('refuses a repeat with the code of the state it is already in', async () => {
        const target = await accountHolding('customer');

        const activeAgain = await userService.activate(target.id, callerContextAs('moderator'));
        await userService.deactivate(target.id, callerContextAs('moderator'));
        const inactiveAgain = await userService.deactivate(target.id, callerContextAs('moderator'));

        expect(activeAgain).toMatchObject({ success: false, status: 409 });
        expect(refusalCode(activeAgain)).toBe('USER_ALREADY_ACTIVE');
        expect(inactiveAgain).toMatchObject({ success: false, status: 409 });
        expect(refusalCode(inactiveAgain)).toBe('USER_ALREADY_INACTIVE');
    });

    it('answers 404 for an account that does not exist', async () => {
        const result = await userService.deactivate(
            '64b64b64b64b64b64b64b64b',
            callerContextAs('moderator')
        );

        expect(result).toMatchObject({ success: false, status: 404 });
    });

    it('leaves a protected account as it was, for a caller without role management', async () => {
        const admin = await accountHolding('admin');

        const result = await userService.deactivate(admin.id, callerContextAs('moderator', 'else'));

        expect(refusalCode(result)).toBe('ROLE_MANAGEMENT_REQUIRED');
        expect(await activeOf(admin.id)).toBe(true);
    });
});

describe('the protection of staff accounts', () => {
    // [caller role, account holds, expected]
    it.each([
        ['support', 'customer', 'allowed'],
        ['support', 'unverified', 'allowed'],
        ['moderator', 'customer', 'allowed'],
        ['admin', 'customer', 'allowed'],
        ['admin', 'moderator', 'allowed'],
        ['admin', 'admin', 'allowed'],
        ['support', 'support', 'ROLE_MANAGEMENT_REQUIRED'],
        ['support', 'moderator', 'ROLE_MANAGEMENT_REQUIRED'],
        ['moderator', 'support', 'ROLE_MANAGEMENT_REQUIRED'],
        ['support', 'admin', 'ROLE_MANAGEMENT_REQUIRED'],
        ['moderator', 'admin', 'ROLE_MANAGEMENT_REQUIRED']
    ])('%s editing a %s: %s', async (callerRole, ownerRole, expected) => {
        const owner = await accountHolding(ownerRole, 'owner');

        const result = await userService.updateById(
            owner.id,
            { username: 'edited' },
            callerContextAs(callerRole, 'someone-else')
        );

        const allowed = expected === 'allowed';
        expect(allowed ? result.success : refusalCode(result)).toBe(allowed ? true : expected);
    });

    it('leaves a protected account untouched, and records the failed attempt', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const owner = await accountHolding('admin');

        await userService.updateById(
            owner.id,
            { username: 'taken-over' },
            callerContextAs('moderator', 'someone-else')
        );

        expect(await usernameOf(owner.id)).not.toBe('taken-over');
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: 'security.forbidden',
                outcome: 'failure',
                targetType: 'user',
                targetId: owner.id,
                metadata: expect.objectContaining({ reason: 'role_protected', tenantRule: true })
            })
        );
    });

    it('judges the caller’s own account like any other', async () => {
        const admin = await accountHolding('admin');
        const support = await accountHolding('support');

        const own = await Promise.all([
            userService.updateById(
                admin.id,
                { username: 'me-admin' },
                callerContextAs('admin', admin.id)
            ),
            userService.updateById(
                support.id,
                { username: 'me-support' },
                callerContextAs('support', support.id)
            )
        ]);

        expect(own.map((result) => result.success)).toEqual([true, false]);
        expect(refusalCode(own[1])).toBe('ROLE_MANAGEMENT_REQUIRED');
    });

    it('refuses every role but a role manager the platform operator’s account', async () => {
        const operator = await accountHolding('customer', 'operator-account');
        await seedMembership(operator.id, null, 'platform', 'operator');

        const results = await Promise.all(
            ['support', 'moderator', 'admin'].map((role) =>
                userService.updateById(
                    operator.id,
                    { username: `by-${role}` },
                    callerContextAs(role, 'someone-else')
                )
            )
        );

        expect(results.map((result) => (result.success ? 'allowed' : refusalCode(result)))).toEqual(
            ['ROLE_MANAGEMENT_REQUIRED', 'ROLE_MANAGEMENT_REQUIRED', 'allowed']
        );
    });

    it('protects an account holding a role in either scope', async () => {
        const both = await accountHolding('support', 'both-roles');
        await seedMembership(both.id, null, 'platform', 'operator');

        const result = await userService.updateById(
            both.id,
            { username: 'by-moderator' },
            callerContextAs('moderator', 'someone-else')
        );

        expect(refusalCode(result)).toBe('ROLE_MANAGEMENT_REQUIRED');
    });

    it('applies to a soft delete, a hard delete and a restore', async () => {
        const admin = await accountHolding('admin');
        const moderatorContext = callerContextAs('moderator', 'someone-else');

        const soft = await userService.removeById(admin.id, false, moderatorContext);
        const hard = await userService.removeById(admin.id, true, moderatorContext);
        const restore = await userService.restoreById(admin.id, moderatorContext);

        expect([soft, hard, restore].map((result) => refusalCode(result))).toEqual([
            'ROLE_MANAGEMENT_REQUIRED',
            'ROLE_MANAGEMENT_REQUIRED',
            'ROLE_MANAGEMENT_REQUIRED'
        ]);
        expect(await stored(admin.id)).not.toBeNull();
    });

    it('lets a moderator erase a customer', async () => {
        const customer = await accountHolding('customer');

        const result = await userService.removeById(
            customer.id,
            false,
            callerContextAs('moderator', 'someone-else')
        );

        expect(result.success).toBe(true);
    });
});

/** The caller of a role, acting on an account that is not their own. */
const someoneElse = (role: string) => callerContextAs(role, 'someone-else');

describe('the role door', () => {
    it('refuses a caller without role management, and writes nothing', async () => {
        const target = await accountHolding('customer');

        const result = await userService.assignUserRole(
            target.id,
            'support',
            someoneElse('moderator')
        );

        expect(refusalCode(result)).toBe('ROLE_MANAGEMENT_REQUIRED');
        expect(await heldRole(target.id)).toBeNull();
    });

    it('lets an administrator grant a role, and take it away', async () => {
        const target = await accountHolding('customer');
        const admin = someoneElse('admin');

        const granted = await userService.assignUserRole(target.id, 'support', admin);
        const grantedRole = await heldRole(target.id);
        const revoked = await userService.revokeUserRole(target.id, admin);

        expect([granted.success, revoked.success]).toEqual([true, true]);
        expect(grantedRole).toBe('support');
        expect(await heldRole(target.id)).toBeNull();
    });

    it('replaces the role held with a different one: the last write wins', async () => {
        const target = await accountHolding('support');

        const result = await userService.assignUserRole(
            target.id,
            'moderator',
            someoneElse('admin')
        );

        expect(result.success).toBe(true);
        expect(await heldRole(target.id)).toBe('moderator');
    });

    it('answers 409 to a repeat of either move, writing and auditing nothing', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const held = await accountHolding('support');
        const plain = await accountHolding('customer');
        const admin = someoneElse('admin');
        auditSpy.mockClear();

        const again = await userService.assignUserRole(held.id, 'Support', admin);
        const none = await userService.revokeUserRole(plain.id, admin);

        expect([again, none].map((result) => refusalCode(result))).toEqual([
            'USER_ROLE_ALREADY_ASSIGNED',
            'USER_ROLE_NOT_ASSIGNED'
        ]);
        expect(auditSpy).not.toHaveBeenCalled();
    });

    it('refuses a caller without role management taking a role away', async () => {
        const target = await accountHolding('support');

        const result = await userService.revokeUserRole(target.id, someoneElse('moderator'));

        expect(refusalCode(result)).toBe('ROLE_MANAGEMENT_REQUIRED');
        expect(await heldRole(target.id)).toBe('support');
    });

    it.each(['no-such-role', 'customer'])(
        'refuses %s with a 422 naming role, and audits the refusal',
        async (role) => {
            const auditSpy = observePort(auditPort.emitAuditEvent);
            const target = await accountHolding('customer');

            const result = await userService.assignUserRole(target.id, role, someoneElse('admin'));

            expect(result).toMatchObject({
                success: false,
                status: 422,
                errors: [{ code: 'VALIDATION_ERROR', details: { field: 'role' } }]
            });
            expect(auditSpy).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'access.role.assigned', outcome: 'failure' })
            );
        }
    );

    it('answers 404 for an account that does not exist', async () => {
        const missing = '64b7f0000000000000000000';

        const results = await Promise.all([
            userService.assignUserRole(missing, 'support', someoneElse('admin')),
            userService.revokeUserRole(missing, someoneElse('admin'))
        ]);

        expect(results.map((result) => (result as ResponseReject).status)).toEqual([404, 404]);
    });

    it('moves the account’s revision, since the role lives outside the document', async () => {
        const target = await accountHolding('customer');
        const before = await stored(target.id);

        await userService.assignUserRole(target.id, 'support', someoneElse('admin'));

        const after = await stored(target.id);
        expect(after?.updatedAt).not.toEqual(before?.updatedAt);
    });
});

/** `id` in capitals: the same account to Mongo, a different string to every comparison after it. */
const typedInCapitals = (id: string): string => {
    const typed = id.toUpperCase();
    // A letterless id would pass untouched and prove nothing.
    expect(typed).not.toBe(id);
    return typed;
};

describe('an account id typed in capitals', () => {
    it.each([
        [
            'updateById',
            (x: string) =>
                userService.updateById(x, { username: 'taken' }, someoneElse('moderator'))
        ],
        [
            'a soft delete',
            (x: string) => userService.removeById(x, false, someoneElse('moderator'))
        ],
        ['a hard delete', (x: string) => userService.removeById(x, true, someoneElse('moderator'))],
        ['restoreById', (x: string) => userService.restoreById(x, someoneElse('moderator'))],
        ['activate', (x: string) => userService.activate(x, someoneElse('moderator'))],
        ['deactivate', (x: string) => userService.deactivate(x, someoneElse('moderator'))]
    ])(
        'a moderator is refused an administrator through %s, which audits the loaded id',
        async (_name, run) => {
            const auditSpy = observePort(auditPort.emitAuditEvent);
            const admin = await accountHolding('admin');

            const result = await run(typedInCapitals(admin.id));

            expect(refusalCode(result)).toBe('ROLE_MANAGEMENT_REQUIRED');
            const after = await stored(admin.id);
            expect(after).toMatchObject({ active: true, username: admin.username });
            expect(after?.deletedAt).toBeUndefined();
            expect(auditSpy).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'security.forbidden', targetId: admin.id })
            );
        }
    );

    it('audits a ban, a lift and a restore under the stored id', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const customer = await accountHolding('customer');
        const typed = typedInCapitals(customer.id);

        await userService.deactivate(typed, someoneElse('moderator'));
        await userService.activate(typed, someoneElse('admin'));
        await userService.removeById(customer.id, false, someoneElse('admin'));
        await userService.restoreById(typed, someoneElse('admin'));

        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({ action: 'admin.user.banned', targetId: customer.id })
        );
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({ action: 'admin.user.unbanned', targetId: customer.id })
        );
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({ action: 'admin.user.restored', targetId: customer.id })
        );
    });

    it('grants and takes away a role, auditing the loaded id', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const target = await accountHolding('customer');
        const typed = typedInCapitals(target.id);

        const granted = await userService.assignUserRole(typed, 'support', someoneElse('admin'));
        const heldAfterGrant = await heldRole(target.id);
        const revoked = await userService.revokeUserRole(typed, someoneElse('admin'));

        expect([granted.success, revoked.success]).toEqual([true, true]);
        expect(heldAfterGrant).toBe('support');
        expect(await heldRole(target.id)).toBeNull();
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({ action: 'access.role.assigned', targetId: target.id })
        );
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({ action: 'access.role.revoked', targetId: target.id })
        );
    });

    it.each([
        ['a caller without role management', 'moderator', 'support'],
        ['a role nobody can be given', 'admin', 'no-such-role']
    ])('audits a refused grant by %s under the stored id', async (_name, callerRole, role) => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const target = await accountHolding('customer');

        const result = await userService.assignUserRole(
            typedInCapitals(target.id),
            role,
            someoneElse(callerRole)
        );

        expect(result.success).toBe(false);
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: 'access.role.assigned',
                outcome: 'failure',
                targetId: target.id
            })
        );
    });

    it('replaces the role an account holds, in its one membership row', async () => {
        const target = await accountHolding('support');

        const result = await userService.assignUserRole(
            typedInCapitals(target.id),
            'manager',
            someoneElse('admin')
        );

        const memberships = await membershipModel.find().lean();
        const rows = memberships.filter((row) => row.userId.toLowerCase() === target.id);
        expect(result.success).toBe(true);
        expect(rows).toHaveLength(1);
        expect(await heldRole(target.id)).toBe('manager');
    });
});
