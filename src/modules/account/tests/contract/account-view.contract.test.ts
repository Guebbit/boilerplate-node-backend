/**
 * @module
 * `GET /account` carries the caller's abilities and idle clock — the rules the server enforces, as
 * a client receives them.
 *
 * What matters is not that the answer has the members, but that the abilities are the SAME rules
 * the server just used. A client that greys out from its own copy of the policy keeps a duplicate,
 * and the duplicate drifts silently: nobody finds out until a button that was rendered answers 403.
 *
 * So these assert the round trip — pack here, unpack there, ask both — rather than the shape.
 */

import '@tests/contract';
import { api, authenticateAs, authenticateAsRole } from '@tests/http';
import { unpackRules } from '@casl/ability/extra';
import { createMongoAbility, subject, type MongoAbility } from '@casl/ability';
import { setupTestDb } from '@tests/setup-test-db';
import { permissionModelVersion, PERMISSION_RULES } from '@kernel/permissions';
import { logger } from '@infrastructure/adapters/logger';
import { setAccountViews } from '../../session/account-view';

setupTestDb();

/**
 * Rebuild ONE scope's ability the way a browser would, from what the wire carried.
 *
 * Takes the scope by name because the two lists are never merged: a client builds one ability per
 * scope and asks the one that owns the subject.
 */
const abilityFrom = (
    body: { abilities: { tenant: unknown[]; platform: unknown[] } },
    scope: 'tenant' | 'platform'
): MongoAbility => createMongoAbility(unpackRules(body.abilities[scope] as never) as never);

describe('GET /account abilities', () => {
    it('carries a staff member’s own-rows rule, and only their own rows', async () => {
        const { user, bearer } = await authenticateAsRole('editor');

        const response = await api().get('/account').set('Authorization', bearer).expect(200);
        const ability = abilityFrom(response.body, 'tenant');
        const { tenantId } = response.body.abilities;

        expect(ability.can('read', subject('Note', { userId: user.id, tenantId }))).toBe(true);
        expect(ability.can('read', subject('Note', { userId: 'somebody-else', tenantId }))).toBe(
            false
        );
    });

    it('carries a tenant owner’s rules, which narrow nothing', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api().get('/account').set('Authorization', bearer).expect(200);
        const { tenantId } = response.body.abilities;

        // The same key that lets the route guard through: one rule set, asked twice.
        expect(
            abilityFrom(response.body, 'tenant').can('delete', subject('Note', { tenantId }))
        ).toBe(true);
    });

    it('keeps the two scopes apart in the one payload', async () => {
        /**
         * The tenant's admin AND the installation's operator — two memberships, the one caller that
         * can prove the lists do not leak into each other.
         */
        const { bearer } = await authenticateAs('admin');

        const response = await api().get('/account').set('Authorization', bearer).expect(200);

        expect(
            abilityFrom(response.body, 'platform').can('read', subject('ObservabilitySnapshot', {}))
        ).toBe(true);
        expect(
            abilityFrom(response.body, 'tenant').can('read', subject('ObservabilitySnapshot', {}))
        ).toBe(false);
    });

    it('hands a caller with no platform membership an empty platform list', async () => {
        // Empty rather than absent: every caller gets the same shape.
        const { bearer } = await authenticateAs('user');

        const response = await api().get('/account').set('Authorization', bearer).expect(200);

        expect(response.body.abilities.platform).toEqual([]);
    });

    it('states a version that moves with the RULES, not with a role', async () => {
        const { bearer } = await authenticateAs('user');

        const response = await api().get('/account').set('Authorization', bearer).expect(200);

        expect(response.body.abilities.version).toBe(
            permissionModelVersion(PERMISSION_RULES.map((entry) => entry.id))
        );
    });

    it('lists the roles an administrator may assign, and not the platform one', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api().get('/account').set('Authorization', bearer).expect(200);
        const { grantableRoles } = response.body.abilities;

        expect(grantableRoles).toEqual(expect.arrayContaining(['manager', 'moderator', 'admin']));
        expect(grantableRoles).not.toContain('operator');
        expect(grantableRoles).not.toContain('customer');
    });

    it('does not carry the removed subject list', async () => {
        const { bearer } = await authenticateAs('user');

        const response = await api().get('/account').set('Authorization', bearer).expect(200);

        expect(response.body.abilities).not.toHaveProperty('subjects');
    });

    it('answers the idle clock beside the account, and leaves a customer’s timeout absent', async () => {
        const { bearer } = await authenticateAs('user');

        const response = await api().get('/account').set('Authorization', bearer).expect(200);

        expect(typeof response.body.activity.lastActiveAt).toBe('string');
        expect(response.body.activity).not.toHaveProperty('idleTimeoutSeconds');
    });

    it('lets a PATCH /account carry an earlier read’s tag: a write compares only the edit part', async () => {
        const { bearer } = await authenticateAs('user');
        const first = await api().get('/account').set('Authorization', bearer).expect(200);
        // A later read moves the body part of the tag (`lastActiveAt`), never the edit part.
        await api().get('/account').set('Authorization', bearer).expect(200);

        const write = await api()
            .patch('/account')
            .set('Authorization', bearer)
            .set('If-Match', first.headers.etag)
            .send({ username: 'renamed-after-two-reads' });

        expect(first.headers.etag).toMatch(/^"\d+\.[\w-]+"$/);
        expect(write.status).toBe(200);
    });

    it('refuses a PATCH /account whose tag was read before a role change: the role moves the edit part', async () => {
        const { bearer, user } = await authenticateAs('user');
        const { bearer: adminBearer } = await authenticateAs('admin');
        const before = await api().get('/account').set('Authorization', bearer).expect(200);
        await api()
            .post(`/users/${String(user._id)}/assign-role`)
            .set('Authorization', adminBearer)
            .send({ role: 'support' })
            .expect(200);

        const write = await api()
            .patch('/account')
            .set('Authorization', bearer)
            .set('If-Match', before.headers.etag)
            .send({ username: 'renamed-after-role-change' });

        expect(write.status).toBe(412);
    });
});

/**
 * What other modules add to the answer (`AppModule.accountView`). `purchaseHold` stands in for
 * "a member the base answer lacks": the one a module of this repo adds.
 */
describe('GET /account with a module’s part', () => {
    afterEach(() => {
        // Back to no parts at all, so the next case installs exactly its own.
        setAccountViews([]);
        jest.restoreAllMocks();
    });

    it('merges the part’s members into the answer, beside the account and the abilities', async () => {
        setAccountViews([
            () =>
                Promise.resolve({
                    purchaseHold: {
                        until: '2099-01-01T00:00:00.000Z',
                        reason: 'staff',
                        setAt: '2098-01-01T00:00:00.000Z'
                    }
                })
        ]);
        const { bearer } = await authenticateAs('user');

        const response = await api().get('/account').set('Authorization', bearer).expect(200);

        expect(response.body.purchaseHold).toMatchObject({ reason: 'staff' });
        expect(response.body.abilities.tenant.length).toBeGreaterThan(0);
    });

    it('fails the whole answer when a part rejects, rather than answering without it', async () => {
        jest.spyOn(logger, 'error').mockImplementation(() => logger);
        // Signed in first: the sign-in answer carries the account view too.
        const { bearer } = await authenticateAs('user');
        setAccountViews([() => Promise.reject(new Error('a module could not answer'))]);

        const response = await api().get('/account').set('Authorization', bearer);

        expect(response.status).toBe(500);
        expect(response.body).not.toHaveProperty('abilities');
    });
});
