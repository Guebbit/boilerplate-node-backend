/**
 * @module
 * The trail a second factor leaves: a sign-in or a re-check proven with a BACKUP code is marked on
 * the audit row it already writes and mails the owner how many codes are left, while an app code
 * does neither; setting a method up is audited whatever the outcome; turning it off and mailing a
 * login code are audited too. The rows are read where the persistence sink would store them,
 * after the credential scrubber ran.
 */

import { api } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { codeFor } from '@tests/totp';
import { forgetSessionEpoch } from '@tests/session-epoch';
import { registerAuditSink, type AuditEntry } from '@infrastructure/observability/audit';
import { createUser, userRepository, PLAIN_PASSWORD } from '@modules/users/tests/factories';
import { accountUserService } from '@modules/users/friends/account';
import { accountAuditActions } from '../../audit';

/** Every mail the app queued, newest last. Named `mock*` because `jest.mock` is hoisted. */
const mockOutbox: { template: string; data: Record<string, unknown> }[] = [];

jest.mock('@infrastructure/adapters/mailer', () => ({
    ...jest.requireActual<typeof import('@infrastructure/adapters/mailer')>(
        '@infrastructure/adapters/mailer'
    ),
    enqueueEmail: jest.fn((_envelope: unknown, template: string, data: Record<string, unknown>) => {
        mockOutbox.push({ template, data });
        return Promise.resolve();
    })
}));

setupTestDb();

beforeEach(() => {
    setEnvironment({ NODE_MAIL_TRANSPORT: 'outbox' });
    mockOutbox.length = 0;
});

/** Every audit row the sink was handed, once {@link signedIn} has booted the app. */
const rows: AuditEntry[] = [];

/** The rows of one action. */
const rowsOf = (action: string) => rows.filter((row) => row.action === action);

/** The mails of one template. */
const mailsOf = (template: string) => mockOutbox.filter((mail) => mail.template === template);

/** A signed-in account with the app armed, and its codes. The audit sink is swapped in after boot. */
const signedIn = async () => {
    const user = await createUser({ verifiedAt: new Date(), email: 'ada@example.com' });
    const login = await api()
        .post('/account/login')
        .send({ email: user.email, password: PLAIN_PASSWORD });
    const bearer = `Bearer ${login.body.token as string}`;
    const setup = await api()
        .post('/account/2fa/methods/totp/setup')
        .set('Authorization', bearer)
        .send();
    const { secret } = setup.body as { secret: string };
    const confirm = await api()
        .post('/account/2fa/methods/totp/confirm')
        .set('Authorization', bearer)
        .send({ code: await codeFor(secret, 0) });
    await forgetSessionEpoch(bearer);

    rows.length = 0;
    registerAuditSink((entry) => rows.push(entry));
    mockOutbox.length = 0;
    return { user, bearer, secret, backupCodes: confirm.body.backupCodes as string[] };
};

/** A login, both steps, with `code`. */
const loginWith = async (email: string, code: string) => {
    const login = await api().post('/account/login').send({ email, password: PLAIN_PASSWORD });
    return api().post('/account/login/2fa').send({ challenge: login.body.challenge, code });
};

describe('signing in with a backup code', () => {
    it('marks the login row with the factor, and mails the owner how many codes are left', async () => {
        const { user, backupCodes } = await signedIn();

        const response = await loginWith(user.email, backupCodes[0]);

        expect(response.status).toBe(200);
        // The key is `factor`: the scrubber redacts any key containing "backupcode".
        expect(rowsOf(accountAuditActions.AUTH_LOGIN)[0]?.metadata).toEqual({
            factor: 'backup-code'
        });
        const mails = mailsOf('account.two-factor-backup-code-used');
        expect(mails).toHaveLength(1);
        expect(String(mails[0].data.body)).toContain('Backup codes left: 9.');
    });

    it('leaves the login row bare and sends no mail for an app code', async () => {
        const { user, secret } = await signedIn();

        const response = await loginWith(user.email, await codeFor(secret, 1));

        expect(response.status).toBe(200);
        expect(rowsOf(accountAuditActions.AUTH_LOGIN)[0]?.metadata).toBeUndefined();
        expect(mailsOf('account.two-factor-backup-code-used')).toEqual([]);
    });
});

/** A re-check with the password and one code. */
const reauth = (bearer: string, otp: string) =>
    api()
        .post('/account/reauth')
        .set('Authorization', bearer)
        .send({ method: 'password', password: PLAIN_PASSWORD, otp });

describe('re-checking with a backup code', () => {
    it('marks the re-check row with the factor and mails the owner once', async () => {
        const { bearer, backupCodes } = await signedIn();

        const response = await reauth(bearer, backupCodes[0]);

        expect(response.status).toBe(200);
        expect(rowsOf(accountAuditActions.AUTH_REAUTHENTICATED)[0]?.metadata).toEqual({
            method: 'password',
            factor: 'backup-code'
        });
        const mails = mailsOf('account.two-factor-backup-code-used');
        expect(mails).toHaveLength(1);
        expect(String(mails[0].data.body)).toContain('confirm it');
        expect(String(mails[0].data.body)).toContain('Backup codes left: 9.');
        // The answer is the contract's: the audit-only flag stays server-side.
        expect(response.body).not.toHaveProperty('byBackupCode');
    });

    it('marks nothing and mails nothing for an app code', async () => {
        const { bearer, secret } = await signedIn();

        const response = await reauth(bearer, await codeFor(secret, 1));

        expect(response.status).toBe(200);
        expect(rowsOf(accountAuditActions.AUTH_REAUTHENTICATED)[0]?.metadata).toEqual({
            method: 'password'
        });
        expect(mailsOf('account.two-factor-backup-code-used')).toEqual([]);
    });
});

describe('a change proven with a backup code', () => {
    it('regenerating marks the row with the factor and mails ONE notice: the replaced one', async () => {
        const { bearer, backupCodes } = await signedIn();

        const response = await api()
            .post('/account/2fa/backup-codes')
            .set('Authorization', bearer)
            .send({ code: backupCodes[0] });

        expect(response.status).toBe(200);
        expect(rowsOf(accountAuditActions.AUTH_2FA_BACKUP_CODES_REGENERATED)[0]?.metadata).toEqual({
            method: 'all',
            factor: 'backup-code'
        });
        expect(mailsOf('account.two-factor-backup-code-used')).toEqual([]);
        expect(mailsOf('account.two-factor-changed')).toHaveLength(1);
    });
});

/** Starts a setup of the authenticator app with the given body. */
const setup = (bearer: string, body: Record<string, unknown>) =>
    api().post('/account/2fa/methods/totp/setup').set('Authorization', bearer).send(body);

describe('starting a setup', () => {
    it('is audited when it works, naming the factor that proved it', async () => {
        const { bearer, backupCodes } = await signedIn();

        const response = await setup(bearer, { code: backupCodes[0] });

        expect(response.status).toBe(200);
        expect(rowsOf(accountAuditActions.AUTH_2FA_SETUP)).toMatchObject([
            { outcome: 'success', metadata: { method: 'totp', factor: 'backup-code' } }
        ]);
    });

    it('is audited when the code is wrong', async () => {
        const { bearer } = await signedIn();

        await setup(bearer, { code: '000000' });

        expect(rowsOf(accountAuditActions.AUTH_2FA_SETUP)).toMatchObject([
            { outcome: 'failure', metadata: { method: 'totp' } }
        ]);
    });

    it('is audited when no code was sent', async () => {
        const { bearer } = await signedIn();

        const response = await setup(bearer, {});

        expect(response.status).toBe(422);
        expect(rowsOf(accountAuditActions.AUTH_2FA_SETUP)).toMatchObject([{ outcome: 'failure' }]);
    });

    it('is audited when the account is locked', async () => {
        const { user, bearer, secret } = await signedIn();
        await userRepository.updateMany(
            { _id: user.id },
            { $set: { mfaFailures: 10, mfaLockedUntil: new Date(Date.now() + 60_000) } }
        );

        const response = await setup(bearer, { code: await codeFor(secret, 1) });

        expect(response.status).toBe(429);
        expect(rowsOf(accountAuditActions.AUTH_2FA_SETUP)).toMatchObject([{ outcome: 'failure' }]);
    });
});

describe('turning two-factor off', () => {
    it('is audited, naming every method and the backup code that proved it', async () => {
        const { bearer, backupCodes } = await signedIn();

        const response = await api()
            .post('/account/2fa/disable')
            .set('Authorization', bearer)
            .send({ code: backupCodes[0] });

        expect(response.status).toBe(200);
        expect(rowsOf(accountAuditActions.AUTH_2FA_DISABLED)).toMatchObject([
            { outcome: 'success', metadata: { method: 'all', factor: 'backup-code' } }
        ]);
    });
});

describe('a login code mailed on an unauthenticated request', () => {
    it('is audited, naming the method', async () => {
        const user = await createUser({ verifiedAt: new Date(), email: 'mailed@example.com' });
        const withMail = await accountUserService.findByIdWithCredentials(user.id);
        if (!withMail) throw new Error('the account was not stored');
        withMail.twoFactorMethods.push({ method: 'email', enrolledAt: new Date() });
        await accountUserService.persistTwoFactorWrite(withMail);
        const login = await api()
            .post('/account/login')
            .send({ email: user.email, password: PLAIN_PASSWORD });
        rows.length = 0;
        registerAuditSink((entry) => rows.push(entry));

        const response = await api()
            .post('/account/login/2fa/send')
            .send({ challenge: login.body.challenge, method: 'email' });

        expect(response.status).toBe(200);
        expect(rowsOf(accountAuditActions.AUTH_2FA_CODE_SENT)).toMatchObject([
            { outcome: 'success', metadata: { method: 'email' } }
        ]);
    });
});
