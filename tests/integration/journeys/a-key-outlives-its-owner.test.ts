// requires-module: api-keys, webhooks, users
/**
 * @module
 * Journey: a key outlives its owner.
 *
 * An administrator creates a key for a program and is then demoted. The program keeps working;
 * the other key managers are mailed that the key needs replacing (not the person demoted). One of
 * them creates the replacement and revokes the old key: the old key is refused from then on, and
 * the owner and the other manager are mailed who revoked it.
 *
 * Asserts the chain across `users` (the role event), `api-keys` (the key, the mails) and
 * `webhooks` (the route the program calls); each module's own rules have their own tests.
 */
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, loginBearer } from '@tests/http';
import { drain } from '@tests/drain';
import { mailsTo, useOutboxMail, waitForMail } from '@tests/journey-mail';
import { DAY_MS } from '@domain-primitives/time';
import { createUser } from '@modules/users/tests/factories';

setupTestDb();

beforeEach(() => {
    useOutboxMail();
});

/** The three administrators: the key's owner, the one who replaces it, and a bystander. */
const ADMINS = {
    owner: { email: 'key.owner@example.com', username: 'keyowner' },
    replacer: { email: 'key.replacer@example.com', username: 'keyreplacer' },
    bystander: { email: 'key.bystander@example.com', username: 'keybystander' }
};

/** Creates an administrator and signs them in, their authenticator app armed. */
const adminSignedIn = (who: { email: string; username: string }) =>
    createUser({ ...who, verifiedAt: new Date() }, 'admin').then((user) =>
        loginBearer(who.email).then((bearer) => ({ user, bearer }))
    );

/** Creates a key holding `read:WebhookSubscription` through the route; answers its id and secret. */
const createKey = async (bearer: string, name: string) => {
    const response = await api()
        .post('/api-keys')
        .set('Authorization', bearer)
        .send({
            name,
            permissions: ['read:WebhookSubscription'],
            expiresAt: new Date(Date.now() + 7 * DAY_MS).toISOString()
        });
    expect(response.status).toBe(201);

    return { id: response.body.id as string, secret: response.body.secret as string };
};

/** What the program sees when it calls a route its key may read. */
const programCalls = (secret: string) =>
    api()
        .get('/webhooks/subscriptions')
        .set('Authorization', `Bearer ${secret}`)
        .then((response) => response.status);

it('keeps the key working after its owner is demoted, and tells the managers to replace it', async () => {
    const owner = await adminSignedIn(ADMINS.owner);
    const replacer = await adminSignedIn(ADMINS.replacer);
    await adminSignedIn(ADMINS.bystander);
    const old = await createKey(owner.bearer, 'the program');
    expect(await programCalls(old.secret)).toBe(200);

    const demoted = await api()
        .post(`/users/${owner.user.id}/revoke-role`)
        .set('Authorization', replacer.bearer);
    await drain();

    expect(demoted.status).toBe(200);
    expect(await programCalls(old.secret)).toBe(200);
    const asked = await waitForMail(ADMINS.replacer.email, 'api-keys.replace');
    expect(asked.lines.join(' ')).toContain('the program');
    expect(mailsTo(ADMINS.bystander.email, 'api-keys.replace')).toHaveLength(1);
    expect(mailsTo(ADMINS.owner.email, 'api-keys.replace')).toHaveLength(0);

    const replacement = await createKey(replacer.bearer, 'the program, again');
    const revoked = await api().delete(`/api-keys/${old.id}`).set('Authorization', replacer.bearer);

    expect(revoked.status).toBe(204);
    expect(await programCalls(replacement.secret)).toBe(200);
    expect(await programCalls(old.secret)).toBe(401);
    const told = await waitForMail(ADMINS.owner.email, 'api-keys.revoked-by-manager');
    expect(told.lines.join(' ')).toContain(ADMINS.replacer.username);
    expect(mailsTo(ADMINS.bystander.email, 'api-keys.revoked-by-manager')).toHaveLength(1);
    expect(mailsTo(ADMINS.replacer.email, 'api-keys.revoked-by-manager')).toHaveLength(0);
});
