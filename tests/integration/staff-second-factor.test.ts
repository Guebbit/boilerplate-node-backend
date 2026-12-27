/**
 * @module
 * A staff role grants nothing until an authenticator app is armed: the account keeps the customer's
 * powers and can enrol, the staff-only door says so in its own code, enrolling unlocks the role on
 * the next request, taking the role from a signed-in person bites on the next request too, and a key
 * created under the role keeps its fixed rule when the app is lost.
 */
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { settleOutboxNudges } from '@kernel/outbox';
import { mint } from '@modules/api-keys/services/api-keys';
import { createUser, PLAIN_PASSWORD, userRepository } from '@modules/users/tests/factories';
import { accountUserService } from '@modules/users/friends/account';
import { setupTestDb } from '@tests/setup-test-db';
import { api, loginBearer } from '@tests/http';
import { armAuthenticator, TEST_AUTHENTICATOR_SECRET } from '@tests/authenticator';
import { credentialOf } from '@tests/credentials';
import { forgetSessionEpoch } from '@tests/session-epoch';
import { codeFor } from '@tests/totp';
import { seedMembership } from '@modules/access/tests/factories';

setupTestDb();

/** A signed-in staff member who has not enrolled an app: the login answers a session, not a challenge. */
const unarmedStaff = async (role: string, email = `${role}@example.com`) => {
    const user = await createUser({ email, username: role, verifiedAt: new Date() }, role);
    const login = await api().post('/account/login').send({ email, password: PLAIN_PASSWORD });
    return { user, bearer: `Bearer ${login.body.token as string}` as const };
};

describe('a staff role without an authenticator app', () => {
    it('answers the staff door with the enrolment code, and the customer door as usual', async () => {
        const { bearer } = await unarmedStaff('manager');

        const staff = await api().get('/webhooks/subscriptions').set('Authorization', bearer);
        const own = await api().get('/account').set('Authorization', bearer);

        expect(staff.status).toBe(403);
        expect(staff.body.errors[0].code).toBe('SECOND_FACTOR_ENROLLMENT_REQUIRED');
        expect(own.status).toBe(200);
    });

    it('tells the client so on the account answer, and withholds the role’s rules', async () => {
        const { bearer } = await unarmedStaff('manager');

        const account = await api().get('/account').set('Authorization', bearer);

        expect(account.body.abilities.secondFactorRequired).toBe(true);
        // The manager's own rules: `GET /webhooks/subscriptions` above is one of them.
        expect(JSON.stringify(account.body.abilities.tenant)).not.toContain('WebhookSubscription');
    });

    it('is not told apart from a plain refusal when the rule is not the role’s anyway', async () => {
        const { bearer } = await unarmedStaff('editor');

        const response = await api().get('/webhooks/subscriptions').set('Authorization', bearer);

        expect(response.status).toBe(403);
        expect(response.body.errors[0].code).toBe('FORBIDDEN');
    });

    it('is gated on the very next request when the role is granted to a signed-in customer', async () => {
        const user = await createUser({ verifiedAt: new Date() }, 'customer');
        const login = await api()
            .post('/account/login')
            .send({ email: user.email, password: PLAIN_PASSWORD });
        const bearer = `Bearer ${login.body.token as string}`;
        await seedMembership(user.id, DEPLOYMENT_TENANT_ID, 'tenant', 'manager');

        const response = await api().get('/webhooks/subscriptions').set('Authorization', bearer);

        expect(response.body.errors[0].code).toBe('SECOND_FACTOR_ENROLLMENT_REQUIRED');
    });

    it('loses the role’s powers on the next request when it is taken from a signed-in manager', async () => {
        const manager = await createUser(
            { email: 'lost@example.com', username: 'lost', verifiedAt: new Date() },
            'manager'
        );
        const boss = await createUser(
            { email: 'boss@example.com', username: 'boss', verifiedAt: new Date() },
            'admin'
        );
        const bearer = await loginBearer(manager.email);
        const before = await api().get('/account').set('Authorization', bearer);
        await api().get('/webhooks/subscriptions').set('Authorization', bearer).expect(200);

        await api()
            .post(`/users/${manager.id}/revoke-role`)
            .set('Authorization', await loginBearer(boss.email))
            .expect(200);
        const staff = await api().get('/webhooks/subscriptions').set('Authorization', bearer);
        const account = await api().get('/account').set('Authorization', bearer);

        expect(staff.status).toBe(403);
        expect(account.status).toBe(200);
        // The manager's own rules were listed, and are not any more.
        expect(JSON.stringify(before.body.abilities.tenant)).toContain('WebhookSubscription');
        expect(JSON.stringify(account.body.abilities.tenant)).not.toContain('WebhookSubscription');
    });

    it('gates an operator’s platform door the same way', async () => {
        const user = await createUser({ verifiedAt: new Date() }, 'customer');
        await seedMembership(user.id, null, 'platform', 'operator');
        const login = await api()
            .post('/account/login')
            .send({ email: user.email, password: PLAIN_PASSWORD });

        const response = await api()
            .get('/observability/audit')
            .set('Authorization', `Bearer ${login.body.token as string}`);

        expect(response.body.errors[0].code).toBe('SECOND_FACTOR_ENROLLMENT_REQUIRED');
    });

    it('is unlocked on the next request once the app is enrolled', async () => {
        const { bearer } = await unarmedStaff('manager');
        const setup = await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Authorization', bearer)
            .send();
        const { secret } = setup.body as { secret: string };
        await api()
            .post('/account/2fa/methods/totp/confirm')
            .set('Authorization', bearer)
            .send({ code: await codeFor(secret, 0) })
            .expect(200);
        // Enrolling ends the session that did it; the suite keeps its bearer, a client swaps it.
        await forgetSessionEpoch(bearer);

        const staff = await api().get('/webhooks/subscriptions').set('Authorization', bearer);
        const account = await api().get('/account').set('Authorization', bearer);

        expect(staff.status).toBe(200);
        expect(account.body.abilities.secondFactorRequired).toBe(false);
    });
});

describe('what counts as an authenticator app', () => {
    it('arms the staff flag for an app and not for a mailed code', async () => {
        const app = await createUser({ email: 'app@example.com', username: 'app' }, 'manager');
        const mailed = await createUser({ email: 'mail@example.com', username: 'mail' }, 'manager');
        await armAuthenticator(app.id);
        const withMail = await accountUserService.findByIdWithCredentials(mailed.id);
        withMail!.twoFactorMethods.push({ method: 'email', enrolledAt: new Date() });
        await accountUserService.persistTwoFactorWrite(withMail!);

        const appRow = await userRepository.findById(app.id);
        const mailedRow = await userRepository.findById(mailed.id);

        expect(appRow?.authenticatorEnabledAt).toBeInstanceOf(Date);
        expect(mailedRow?.twoFactorEnabledAt).toBeInstanceOf(Date);
        expect(mailedRow?.authenticatorEnabledAt).toBeUndefined();
    });
});

/** An armed manager holding one key, and a bearer to switch the app off with. */
const managerWithKey = async () => {
    const user = await createUser(
        { email: 'keys@example.com', username: 'keys', verifiedAt: new Date() },
        'manager'
    );
    await armAuthenticator(user.id);
    const bearer = await loginBearer(user.email);
    const minted = await mint(
        {
            name: 'integration',
            permissions: ['read:WebhookSubscription'],
            expiresAt: new Date(Date.now() + 7 * 24 * 3_600_000).toISOString()
        },
        {
            caller: {
                id: user.id,
                tenantId: DEPLOYMENT_TENANT_ID,
                scope: 'tenant',
                permissions: ['read:WebhookSubscription'],
                unrestricted: false,
                system: false
            },
            analyticsConsent: false,
            sessionEpoch: 0
        }
    );
    if (!minted.success || !minted.data) throw new Error('mint failed in test setup');
    return { user, bearer, secret: minted.data.secret };
};

describe('losing the authenticator app', () => {
    it('leaves the key working with its fixed staff rule', async () => {
        const { bearer, secret } = await managerWithKey();
        expect(await credentialOf(secret)).toBeDefined();

        await api()
            .post('/account/2fa/disable')
            .set('Authorization', bearer)
            .send({ code: await codeFor(TEST_AUTHENTICATOR_SECRET, 0) })
            .expect(200);
        await settleOutboxNudges();

        const resolved = await credentialOf(secret);
        expect(resolved?.caller.permissions).toContain('read:WebhookSubscription');
    });
});
