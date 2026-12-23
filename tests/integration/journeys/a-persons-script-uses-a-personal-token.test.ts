// requires-module: personal-tokens, account
/**
 * @module
 * Journey: a person's script uses a personal token.
 *
 * A customer makes a read-only token and is mailed. Their script reads their own account with it
 * (200, that person's address) and cannot change it (403). The customer then changes their
 * password: the token is refused from then on, and the "revoked" mail names the reason.
 *
 * Asserts the chain across `account` (the routes, the password change and its event) and
 * `personal-tokens` (the token, the mails, the revoke); each module's own rules have their own tests.
 */
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, loginBearer } from '@tests/http';
import { drain } from '@tests/drain';
import { mailsTo, useOutboxMail, waitForMail } from '@tests/journey-mail';
import { DAY_MS } from '@domain-primitives/time';
import { createUser, PLAIN_PASSWORD, REPLACEMENT_PASSWORD } from '@modules/users/tests/factories';

setupTestDb();

beforeEach(() => {
    useOutboxMail();
});

/** The customer who makes the token. */
const OWNER = { email: 'script.owner@example.com', username: 'scriptowner' };

it('lets a script read its owner’s account until the owner changes the password', async () => {
    await createUser({ ...OWNER, verifiedAt: new Date() });
    const bearer = await loginBearer(OWNER.email);

    const created = await api()
        .post('/account/personal-tokens')
        .set('Authorization', bearer)
        .send({
            name: 'nightly script',
            permissions: ['read:Account'],
            expiresAt: new Date(Date.now() + 7 * DAY_MS).toISOString()
        });
    expect(created.status).toBe(201);
    const secret = created.body.secret as string;
    const madeMail = await waitForMail(OWNER.email, 'personal-tokens.created');
    expect(madeMail.lines.join(' ')).toContain('nightly script');

    const read = await api().get('/account').set('Authorization', `Bearer ${secret}`);
    const write = await api()
        .patch('/account')
        .set('Authorization', `Bearer ${secret}`)
        .send({ username: 'taken-over' });

    expect(read.status).toBe(200);
    expect(read.body.email).toBe(OWNER.email);
    expect(write.status).toBe(403);

    const changed = await api().post('/account/password').set('Authorization', bearer).send({
        currentPassword: PLAIN_PASSWORD,
        password: REPLACEMENT_PASSWORD,
        passwordConfirm: REPLACEMENT_PASSWORD
    });
    await drain();

    expect(changed.status).toBe(200);
    const afterwards = await api().get('/account').set('Authorization', `Bearer ${secret}`);
    expect(afterwards.status).toBe(401);
    const told = await waitForMail(OWNER.email, 'personal-tokens.revoked');
    expect(told.lines.join(' ')).toContain('You changed your password');
    expect(told.lines.join(' ')).toContain('nightly script');
    expect(mailsTo(OWNER.email, 'personal-tokens.revoked')).toHaveLength(1);
});
