/**
 * @module
 * The session answers carry what a client would otherwise ask for next: a sign-in answers with the
 * account view (account, abilities, idle clock), a refresh with the abilities. One test per door,
 * each asserting the SAME abilities `GET /account` publishes — one rule set, however it arrives.
 */

import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api } from '@tests/http';
import { cookieHeader } from '@tests/cookies';
import { createUser, PLAIN_PASSWORD } from '@modules/users/tests/factories';
import { getSessionMode } from '../../session/config';
import { setAccountViews } from '../../session/account-view';

setupTestDb();

/** A sign-in over HTTP, the way a client makes one. */
const signIn = (email: string) =>
    api().post('/account/login').send({ email, password: PLAIN_PASSWORD }).expect(200);

describe('a password sign-in', () => {
    it('answers with the account view, so no follow-up read is needed', async () => {
        const user = await createUser({ email: 'view@example.com' });

        const login = await signIn(user.email);

        expect(login.body.account).toMatchObject({ id: user.id, email: user.email });
        expect(login.body.account.abilities.tenant.length).toBeGreaterThan(0);
        expect(login.body.account.abilities).not.toHaveProperty('subjects');
        expect(typeof login.body.account.activity.lastActiveAt).toBe('string');
    });

    it('answers a staff sign-in with the whole idle timeout and the whole lifetime cap left', async () => {
        const user = await createUser(
            { email: 'staff-clock@example.com', verifiedAt: new Date() },
            'editor'
        );

        const login = await signIn(user.email);
        const { activity } = login.body.account;

        // No session has judged a brand-new sign-in yet, so nothing has been used up.
        expect(activity.idleTimeoutSeconds).toBe(1800);
        expect(activity.idleRemainingSeconds).toBe(1800);
        // The config default (`NODE_SESSION_LIFETIME_STAFF`), whole because the session is new.
        expect(activity.lifetimeRemainingSeconds).toBe(86_400);
    });

    it('leaves a customer’s countdowns out of the sign-in answer', async () => {
        const user = await createUser({ email: 'customer-clock@example.com' });

        const login = await signIn(user.email);
        const { activity } = login.body.account;

        expect(activity).not.toHaveProperty('idleRemainingSeconds');
        expect(activity).not.toHaveProperty('lifetimeRemainingSeconds');
    });

    it('carries the very abilities GET /account answers next', async () => {
        const user = await createUser({ email: 'same@example.com' });

        const login = await signIn(user.email);
        // `jwt` mode hands a bearer; `cookie` mode keeps the credential in the cookie.
        const credential =
            typeof login.body.token === 'string'
                ? { Authorization: `Bearer ${login.body.token}` }
                : { Cookie: cookieHeader(login, '__Host-session') };
        const read = await api().get('/account').set(credential).expect(200);

        expect(login.body.account.abilities).toEqual(read.body.abilities);
    });

    it('answers a wrong password with no account view', async () => {
        const user = await createUser({ email: 'wrong@example.com' });

        const login = await api()
            .post('/account/login')
            .send({ email: user.email, password: 'not-the-password-1' })
            .expect(401);

        expect(login.body).not.toHaveProperty('account');
    });
});

describe('a token refresh', () => {
    it('answers with the abilities as they stand now (jwt mode; a cookie deployment has no refresh)', async () => {
        const user = await createUser({ email: 'refresh-view@example.com' });
        const login = await signIn(user.email);

        const refreshed = await api()
            .post('/account/refresh')
            .set('Cookie', cookieHeader(login, '__Host-session'));

        const cookieMode = getSessionMode() === 'cookie';
        expect(refreshed.status).toBe(cookieMode ? 404 : 200);
        expect(refreshed.body.abilities).toEqual(
            cookieMode ? undefined : login.body.account.abilities
        );
    });
});

describe('a sign-in with a module’s part', () => {
    afterEach(() => {
        // Back to no parts at all.
        setAccountViews([]);
    });

    it('carries the part’s members in the account view', async () => {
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
        const user = await createUser({ email: 'part@example.com' });

        const login = await signIn(user.email);

        expect(login.body.account.purchaseHold).toMatchObject({ reason: 'staff' });
    });
});
