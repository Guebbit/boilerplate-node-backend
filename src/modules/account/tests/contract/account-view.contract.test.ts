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
import { api, authenticateAs, authenticateAsRole, loginBearer } from '@tests/http';
import { unpackRules } from '@casl/ability/extra';
import { createMongoAbility, subject, type MongoAbility } from '@casl/ability';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { DAY_MS, MINUTE_MS } from '@domain-primitives/time';
import { seedMembership } from '@modules/access/tests/factories';
import { createUser } from '@modules/users/tests/factories';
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
 * What other modules add to the answer (`AppModule.accountView`). A build with no module that adds a
 * member has none to merge, so only the failing part is exercised here.
 */
describe('GET /account with a module’s part', () => {
    afterEach(() => {
        // Back to no parts at all, so the next case installs exactly its own.
        setAccountViews([]);
        jest.restoreAllMocks();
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

/** A lock date three days out, as the job would have stored it. */
const ahead = () => new Date(Date.now() + 3 * DAY_MS);

/** `GET /account` as the account that signs in with this address. */
const readAccount = async (email: string) =>
    api()
        .get('/account')
        .set('Authorization', await loginBearer(email))
        .expect(200);

describe('GET /account and the lock date of an address nobody confirmed', () => {
    it('answers the stored date of an open, unconfirmed account', async () => {
        const unverifiedDueAt = ahead();
        const user = await createUser({ email: 'open@example.com', unverifiedDueAt });

        const response = await readAccount(user.email);

        expect(response.body.unverifiedLockAt).toBe(unverifiedDueAt.toISOString());
    });

    it.each([
        [
            'a confirmed address with a date left over',
            () =>
                createUser({
                    email: 'confirmed@example.com',
                    verifiedAt: new Date(),
                    unverifiedDueAt: ahead()
                })
        ],
        [
            'a tenant role',
            () => createUser({ email: 'editor@example.com', unverifiedDueAt: ahead() }, 'editor')
        ],
        [
            'a platform role alone',
            async () => {
                const user = await createUser({
                    email: 'operator@example.com',
                    unverifiedDueAt: ahead()
                });
                await seedMembership(user.id, null, 'platform', 'operator');
                return user;
            }
        ],
        ['no stored date', () => createUser({ email: 'dateless@example.com' })],
        [
            'a date that has passed',
            () =>
                createUser({
                    email: 'late@example.com',
                    unverifiedDueAt: new Date(Date.now() - MINUTE_MS)
                })
        ]
    ])('answers no date for %s', async (_case, makeAccount) => {
        const user = await makeAccount();

        const response = await readAccount(user.email);

        expect(response.body).not.toHaveProperty('unverifiedLockAt');
    });

    it('answers no date while the lock is switched off, whatever is stored', async () => {
        setEnvironment({ NODE_UNVERIFIED_DELETE_DAYS: '0' });
        const user = await createUser({ email: 'off@example.com', unverifiedDueAt: ahead() });

        const response = await readAccount(user.email);

        expect(response.body).not.toHaveProperty('unverifiedLockAt');
    });
});
