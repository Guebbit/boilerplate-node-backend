/**
 * @module
 * The crash window of a one-time link: the spend of the token and the write it unlocks commit in
 * ONE transaction, so a write that fails leaves the link live and the account as it was, and a
 * retry with the same link succeeds. One case per flow, each failing the flow's own write once.
 *
 * Failing a write AFTER the spend ran (not the spend itself) is what proves the rollback: the
 * token row is back only because the transaction aborted. The email undo, whose transaction also
 * takes the password and the other ways in, is raced here too.
 *
 * @see docs/modules/account-sessions.md#spending-a-link
 */

import { MongoServerError } from 'mongodb';
import { api, loginBearer } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { gate, gated } from '@tests/gate';
import { armAuthenticator } from '@tests/authenticator';
import { codeFor } from '@tests/totp';
import { cookieHeader } from '@tests/cookies';
import { MISSING_ID } from '@tests/ids';
import { forgetSessionEpoch } from '@tests/session-epoch';
import { sessionCallerContext } from '@tests/callers';
import { outboxEventModel, settleOutboxNudges } from '@kernel/outbox';
import {
    createUser,
    userRepository,
    PLAIN_PASSWORD,
    REPLACEMENT_PASSWORD,
    openUndoWindow
} from '@modules/users/tests/factories';
import { verificationTokenRepository } from '../../repository';
import { accountService } from '../../services';
import { buildLoginChallenge } from '../../services/two-factor-challenge';
import {
    linkProviderToSignedInAccount,
    OAuthIdentityTakenError,
    startOAuthLink
} from '../../services/oauth';
import { accountUserService } from '@modules/users/friends/account';
import {
    ageTokenSend,
    holdRestoreOpen,
    plantToken,
    sessionRowsOf,
    tokenTypesOf
} from '../factories';

/** Every queued mail, newest last. */
const mockOutbox: { to?: string; template: string; data: Record<string, unknown> }[] = [];

jest.mock('@infrastructure/adapters/mailer', () => ({
    ...jest.requireActual<typeof import('@infrastructure/adapters/mailer')>(
        '@infrastructure/adapters/mailer'
    ),
    enqueueEmail: jest.fn(
        (envelope: { to?: string }, template: string, data: Record<string, unknown>) => {
            mockOutbox.push({ to: envelope.to, template, data });
            return Promise.resolve();
        }
    )
}));

setupTestDb();

beforeEach(() => {
    setEnvironment({ NODE_MAIL_TRANSPORT: 'outbox' });
    mockOutbox.length = 0;
});

afterEach(() => {
    jest.restoreAllMocks();
});

/** The failure a dropped connection looks like: no driver label, so nothing retries it. */
const connectionReset = (): Error =>
    Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' });

/** A failure the driver itself recognises as safe to run the whole transaction again for. */
const transientFailure = (): MongoServerError =>
    new MongoServerError({
        message: 'connection reset, transaction aborted',
        errorLabels: ['TransientTransactionError']
    });

/** The tokens of one kind an account still holds. */
const holds = (userId: string, type: string): Promise<boolean> =>
    tokenTypesOf(userId).then((types) => types.includes(type));

/** One field of the stored account, credentials included. */
const storedField = <
    TKey extends 'verifiedAt' | 'deletedBy' | 'password' | 'email' | 'oauthAccounts'
>(
    userId: string,
    key: TKey
) => userRepository.findByIdWithCredentials(userId).then((account) => account?.[key]);

/** The three address fields, as plain values a matcher can compare. */
const addressesOf = (userId: string) =>
    userRepository.findByIdWithCredentials(userId).then((account) => ({
        email: account?.email,
        previousEmail: account?.previousEmail,
        pendingEmail: account?.pendingEmail
    }));

/** An account with `after@example.com` pending and its confirmation link planted. */
const pendingChange = async () => {
    const user = await createUser({ email: 'before@example.com', verifiedAt: new Date() });
    await userRepository.updateMany(
        { _id: user.id },
        { $set: { pendingEmail: 'after@example.com' } }
    );
    await openUndoWindow(user.id);
    await plantToken(user.id, 'email-change', 'confirm-me', { address: 'after@example.com' });
    return user;
};

/** An account moved away from `old@example.com`, with its undo link live. */
const changedAccount = async () => {
    const user = await createUser({ verifiedAt: new Date(), email: 'new@example.com' });
    await userRepository.updateMany(
        { _id: user.id },
        { $set: { previousEmail: 'old@example.com' } }
    );
    await plantToken(user.id, 'email-change-undo', 'undo-me');
    return user;
};

/** A locked account whose grace is still running. */
const lockedAccount = async (email: string) => {
    const user = await createUser({ email, verifiedAt: new Date() });
    await userRepository.updateMany(
        { _id: user.id },
        {
            $set: {
                deletedAt: new Date(Date.now() - 60_000),
                deletedBy: 'owner',
                purgeAt: new Date(Date.now() + 5 * 86_400_000)
            }
        }
    );
    return user;
};

/** An account with TOTP armed, and the backup codes confirming it handed out. */
const armedAccount = async () => {
    const user = await createUser({ verifiedAt: new Date(), email: 'mfa@example.com' });
    const login = await api()
        .post('/account/login')
        .send({ email: user.email, password: PLAIN_PASSWORD });
    const bearer = `Bearer ${login.body.token as string}`;
    const setup = await api()
        .post('/account/2fa/methods/totp/setup')
        .set('Authorization', bearer)
        .send();
    const confirm = await api()
        .post('/account/2fa/methods/totp/confirm')
        .set('Authorization', bearer)
        .send({ code: await codeFor((setup.body as { secret: string }).secret, 0) });
    await forgetSessionEpoch(bearer);
    return { user, backupCodes: (confirm.body as { backupCodes: string[] }).backupCodes };
};

describe('email verification link', () => {
    it('stays live when the write fails, and works on retry', async () => {
        const user = await createUser({ email: 'verify@example.com' });
        await plantToken(user.id, 'verify', 'verify-me');
        jest.spyOn(userRepository, 'save').mockRejectedValueOnce(connectionReset());

        const failed = await api()
            .post('/account/email-verification/confirm')
            .send({ token: 'verify-me' });

        expect(failed.status).toBeGreaterThanOrEqual(500);
        expect(await holds(user.id, 'verify')).toBe(true);
        expect(await storedField(user.id, 'verifiedAt')).toBeFalsy();

        const retried = await api()
            .post('/account/email-verification/confirm')
            .send({ token: 'verify-me' });

        expect(retried.status).toBe(204);
        expect(await holds(user.id, 'verify')).toBe(false);
        expect(await storedField(user.id, 'verifiedAt')).toBeInstanceOf(Date);
    });
});

describe('email change confirmation link', () => {
    it('stays live when the write fails, and works on retry', async () => {
        const user = await pendingChange();
        jest.spyOn(userRepository, 'save').mockRejectedValueOnce(connectionReset());

        const failed = await api()
            .post('/account/email-change/confirm')
            .send({ token: 'confirm-me' });

        expect(failed.status).toBeGreaterThanOrEqual(500);
        expect(await holds(user.id, 'email-change')).toBe(true);
        expect(await addressesOf(user.id)).toMatchObject({
            email: 'before@example.com',
            pendingEmail: 'after@example.com'
        });

        const retried = await api()
            .post('/account/email-change/confirm')
            .send({ token: 'confirm-me' });

        expect(retried.status).toBe(204);
        expect(await addressesOf(user.id)).toMatchObject({ email: 'after@example.com' });
    });

    it('runs the whole transaction again on a transient error, keeping the undo address', async () => {
        const user = await pendingChange();
        jest.spyOn(userRepository, 'save').mockRejectedValueOnce(transientFailure());

        const response = await api()
            .post('/account/email-change/confirm')
            .send({ token: 'confirm-me' });
        await settleOutboxNudges();

        expect(response.status).toBe(204);
        // The second attempt starts from a document the first one already edited.
        expect(await addressesOf(user.id)).toMatchObject({
            email: 'after@example.com',
            previousEmail: 'before@example.com'
        });
        expect(await holds(user.id, 'email-change')).toBe(false);
        expect(await outboxEventModel.countDocuments({ name: 'user.profile_changed' })).toBe(1);
    });
});

/** `POST /account/email-change/confirm`, with the planted link unless told: the status it answered. */
const confirmChange = (token = 'confirm-me') =>
    api()
        .post('/account/email-change/confirm')
        .send({ token })
        .then((response) => response.status);

/** Ask for `email` as the signed-in holder of `bearer`: the status it answered. */
const requestChange = (bearer: string, email: string) =>
    api()
        .post('/account/email-change')
        .set('Authorization', bearer)
        .send({ email })
        .then((response) => response.status);

/** `POST /account/email-change/resend`: the status it answered. */
const resendChange = (bearer: string) =>
    api()
        .post('/account/email-change/resend')
        .set('Authorization', bearer)
        .then((response) => response.status);

describe('email change confirmation and the links already waiting', () => {
    it('cancels the reset link of the old address, not the undo link', async () => {
        const user = await pendingChange();
        await plantToken(user.id, 'email-change-undo', 'undo-me');
        await accountService.requestPasswordReset('before@example.com', sessionCallerContext);
        const oldReset = tokenOfLast('account.reset-request');

        expect(await confirmChange()).toBe(204);

        expect(await choosePassword(oldReset)).toBe(422);
        // No minute's wait: the pacing reads the deleted row.
        await expect(
            accountService.requestPasswordReset('after@example.com', sessionCallerContext)
        ).resolves.toBe(true);
        expect(await undoPlanted()).toBe(204);
    });

    /**
     * The accepted miss: an undo landing between the commit and the clean-up mails a reset link the
     * clean-up then deletes, and "Forgot password" repairs it.
     */
    it('kills the link of an undo that crosses its clean-up, and "Forgot password" repairs it', async () => {
        const user = await pendingChange();
        await plantToken(user.id, 'email-change-undo', 'undo-me');
        const hold = gated();
        const { removeOfTypes } = verificationTokenRepository;
        jest.spyOn(verificationTokenRepository, 'removeOfTypes').mockImplementationOnce(
            hold.before(removeOfTypes)
        );
        const confirming = confirmChange();
        await hold.reached;

        expect(await undoPlanted()).toBe(204);
        const undoneLink = tokenOfLast('account.email-change-undone');
        hold.release();
        await expect(confirming).resolves.toBe(204);

        expect(await choosePassword(undoneLink)).toBe(422);
        await expect(
            accountService.requestPasswordReset('before@example.com', sessionCallerContext)
        ).resolves.toBe(true);
        expect(await choosePassword(tokenOfLast('account.reset-request'))).toBe(204);
    });
});

describe('email change confirmation link, the address it was mailed to', () => {
    it('proves nothing with a resend that crossed a new request', async () => {
        const user = await pendingChange();
        await ageTokenSend(user.id, 'email-change', 61_000);
        const bearer = await loginBearer('before@example.com');
        const hold = gated();
        const { issue } = verificationTokenRepository;
        jest.spyOn(verificationTokenRepository, 'issue').mockImplementationOnce(hold.before(issue));
        const resending = resendChange(bearer);
        await hold.reached;

        await expect(requestChange(bearer, 'stranger@example.com')).resolves.toBe(200);
        hold.release();
        await expect(resending).resolves.toBe(200);
        const crossed = tokenOfLast('account.verify-request');
        expect(mailsOf('account.verify-request').at(-1)?.to).toBe('after@example.com');

        expect(await confirmChange(crossed)).toBe(422);
        expect(await addressesOf(user.id)).toMatchObject({
            email: 'before@example.com',
            pendingEmail: 'stranger@example.com'
        });

        await ageTokenSend(user.id, 'email-change', 61_000);
        await expect(resendChange(bearer)).resolves.toBe(200);
        expect(mailsOf('account.verify-request').at(-1)?.to).toBe('stranger@example.com');
        expect(await confirmChange(tokenOfLast('account.verify-request'))).toBe(204);
    });

    it('confirms an address typed with capitals', async () => {
        const user = await createUser({ email: 'before@example.com', verifiedAt: new Date() });
        const bearer = await loginBearer('before@example.com');

        await expect(requestChange(bearer, 'After@Example.com')).resolves.toBe(200);

        expect(await confirmChange(tokenOfLast('account.verify-request'))).toBe(204);
        expect(await addressesOf(user.id)).toMatchObject({ email: 'after@example.com' });
    });
});

describe('email change confirmation link, a later write failing', () => {
    it('leaves the address as it was when the announcing outbox row cannot be written', async () => {
        const user = await pendingChange();
        jest.spyOn(outboxEventModel, 'create').mockRejectedValueOnce(connectionReset());

        const failed = await api()
            .post('/account/email-change/confirm')
            .send({ token: 'confirm-me' });

        expect(failed.status).toBeGreaterThanOrEqual(500);
        expect(await addressesOf(user.id)).toMatchObject({
            email: 'before@example.com',
            pendingEmail: 'after@example.com'
        });
        expect(await holds(user.id, 'email-change')).toBe(true);
    });
});

describe('email change undo link', () => {
    it('stays live when the write fails, and works on retry', async () => {
        const user = await changedAccount();
        jest.spyOn(userRepository, 'save').mockRejectedValueOnce(connectionReset());

        const failed = await api().post('/account/email-change/undo').send({ token: 'undo-me' });

        expect(failed.status).toBeGreaterThanOrEqual(500);
        expect(await holds(user.id, 'email-change-undo')).toBe(true);
        expect(await storedField(user.id, 'email')).toBe('new@example.com');

        const retried = await api().post('/account/email-change/undo').send({ token: 'undo-me' });

        expect(retried.status).toBe(204);
        expect(await storedField(user.id, 'email')).toBe('old@example.com');
    });

    it('leaves the link live and every session ended when the old address was taken (409)', async () => {
        const user = await changedAccount();
        const taker = await createUser({
            verifiedAt: new Date(),
            email: 'old@example.com',
            username: 'taker'
        });
        const login = await api()
            .post('/account/login')
            .send({ email: user.email, password: PLAIN_PASSWORD });
        const cookie = cookieHeader(login, '__Host-session');

        const refused = await api().post('/account/email-change/undo').send({ token: 'undo-me' });

        expect(refused.status).toBe(409);
        expect(await holds(user.id, 'email-change-undo')).toBe(true);
        expect(await sessionRowsOf(user.id)).toEqual([]);
        const refresh = await api().post('/account/refresh').set('Cookie', cookie);
        expect(refresh.status).toBe(401);
        expect(await storedField(user.id, 'email')).toBe('new@example.com');

        // The owner frees the address and follows the same link again.
        await userRepository.updateMany(
            { _id: taker.id },
            { $set: { email: 'elsewhere@example.com' } }
        );
        const retried = await api().post('/account/email-change/undo').send({ token: 'undo-me' });

        expect(retried.status).toBe(204);
        expect(await storedField(user.id, 'email')).toBe('old@example.com');
    });
});

/** The mails of one template. */
const mailsOf = (template: string) => mockOutbox.filter((mail) => mail.template === template);

/**
 * The token of the newest mail of one template.
 *
 * @throws {Error} when no link of that template was mailed
 */
const tokenOfLast = (template: string): string => {
    const token = /token=([^&]+)/.exec(String(mailsOf(template).at(-1)?.data.linkUrl))?.[1];
    if (!token) throw new Error(`No ${template} link was mailed`);
    return token;
};

/** Set a new password with a mailed link: the status it answered. */
const choosePassword = (token: string) =>
    api()
        .post('/account/password/reset/confirm')
        .send({
            token,
            password: REPLACEMENT_PASSWORD,
            passwordConfirm: REPLACEMENT_PASSWORD,
            termsAccepted: true
        })
        .then((response) => response.status);

/** `POST /account/email-change/undo` with the planted link: the status it answered. */
const undoPlanted = () =>
    api()
        .post('/account/email-change/undo')
        .send({ token: 'undo-me' })
        .then((response) => response.status);

/** What the undo takes away from an account: the address too, to see all of it move or none. */
const reclaimable = (userId: string) =>
    userRepository.findByIdWithCredentials(userId).then((account) => ({
        email: account?.email,
        password: account?.password,
        providers: account?.oauthAccounts.map((link) => link.provider),
        methods: account?.twoFactorMethods.map((entry) => entry.method)
    }));

describe('email change undo link, its last write failing', () => {
    it('leaves address, password, providers and app as they were, and works on retry', async () => {
        const user = await changedAccount();
        await userRepository.updateMany(
            { _id: user.id },
            { $set: { emailChangeRequestedAt: new Date(Date.now() - 60_000) } }
        );
        await armAuthenticator(user.id);
        await userRepository.linkOAuthAccount(user.id, {
            provider: 'google',
            providerId: 'thief-subject',
            connectedAt: new Date()
        });
        const before = await reclaimable(user.id);
        jest.spyOn(verificationTokenRepository, 'issue').mockRejectedValueOnce(connectionReset());

        expect(await undoPlanted()).toBeGreaterThanOrEqual(500);

        expect(await reclaimable(user.id)).toEqual(before);
        expect(await holds(user.id, 'email-change-undo')).toBe(true);
        expect(mailsOf('account.email-change-undone')).toEqual([]);

        expect(await undoPlanted()).toBe(204);
        expect(await reclaimable(user.id)).toEqual({
            email: 'old@example.com',
            password: undefined,
            providers: [],
            methods: []
        });
    });

    it('mails one link, a working one, when a transient error runs the transaction again', async () => {
        await changedAccount();
        const { issue } = verificationTokenRepository;
        jest.spyOn(verificationTokenRepository, 'issue').mockImplementationOnce((...args) =>
            issue(...args).then(() => {
                throw transientFailure();
            })
        );

        expect(await undoPlanted()).toBe(204);

        expect(mailsOf('account.email-change-undone')).toHaveLength(1);
        expect(await choosePassword(tokenOfLast('account.email-change-undone'))).toBe(204);
    });
});

/** A "Forgot password" for the thief's address, held after its pacing check and before its issue. */
const heldForgotPassword = async () => {
    const hold = gated();
    const { lastSentAt } = verificationTokenRepository;
    jest.spyOn(verificationTokenRepository, 'lastSentAt').mockImplementationOnce(
        hold.after(lastSentAt)
    );
    const sent = accountService.requestPasswordReset('new@example.com', sessionCallerContext);
    await hold.reached;
    return { sent, release: hold.release };
};

describe('the set-up mail of a new account', () => {
    it('goes to the address read in the transaction that made its link', async () => {
        const user = await createUser({ email: 'typed-wrong@example.com' });
        const { issue } = verificationTokenRepository;
        jest.spyOn(verificationTokenRepository, 'issue').mockImplementationOnce((...args) =>
            issue(...args)
                // Staff corrects the address before the transaction commits, and it runs again.
                .then(() =>
                    userRepository.updateMany(
                        { _id: user.id },
                        { $set: { email: 'corrected@example.com' } }
                    )
                )
                .then(() => {
                    throw transientFailure();
                })
        );

        await accountService.requestAccountSetup(user.id);

        expect(mailsOf('account.setup-request').map((mail) => mail.to)).toEqual([
            'corrected@example.com'
        ]);
        expect(await choosePassword(tokenOfLast('account.setup-request'))).toBe(204);
    });

    it('mails nothing and stores no link for an account gone meanwhile', async () => {
        await accountService.requestAccountSetup(MISSING_ID);

        expect(mailsOf('account.setup-request')).toEqual([]);
        expect(await tokenTypesOf(MISSING_ID)).toEqual([]);
    });
});

describe('email change undo link racing a "Forgot password" for the refused address', () => {
    it('kills a link issued while its transaction is open', async () => {
        await changedAccount();
        const forgot = await heldForgotPassword();
        const restore = holdRestoreOpen();
        const undoing = undoPlanted();
        await restore.arrived;

        forgot.release();
        await expect(forgot.sent).resolves.toBe(true);
        restore.release();

        await expect(undoing).resolves.toBe(204);
        expect(await choosePassword(tokenOfLast('account.reset-request'))).toBe(422);
        expect(await choosePassword(tokenOfLast('account.email-change-undone'))).toBe(204);
    });

    it('mails nothing when it tries to issue while the undo is committing', async () => {
        await changedAccount();
        const forgot = await heldForgotPassword();
        const undoHold = gated();
        const tried = gate();
        const { issue } = verificationTokenRepository;
        jest.spyOn(verificationTokenRepository, 'issue')
            // The undo's own issue: held after its write, before the commit.
            .mockImplementationOnce(undoHold.after(issue))
            .mockImplementationOnce((...args) => issue(...args).finally(tried.open));
        const undoing = undoPlanted();
        await undoHold.reached;

        forgot.release();
        await tried.promise;
        undoHold.release();

        await expect(undoing).resolves.toBe(204);
        await expect(forgot.sent).resolves.toBe(false);
        expect(mailsOf('account.reset-request')).toEqual([]);
        expect(await choosePassword(tokenOfLast('account.email-change-undone'))).toBe(204);
    });

    it('mails nothing when it issues after the undo committed', async () => {
        await changedAccount();
        const forgot = await heldForgotPassword();

        expect(await undoPlanted()).toBe(204);
        forgot.release();

        await expect(forgot.sent).resolves.toBe(false);
        expect(mailsOf('account.reset-request')).toEqual([]);
        expect(await choosePassword(tokenOfLast('account.email-change-undone'))).toBe(204);
    });
});

describe('email change undo link racing a resend and its confirmation', () => {
    it('keeps the owner’s address when the resend slipped past the first purge', async () => {
        const user = await pendingChange();
        await plantToken(user.id, 'email-change-undo', 'undo-me');
        await ageTokenSend(user.id, 'email-change', 61_000);
        const thief = await loginBearer('before@example.com');

        const resendHold = gated();
        const { lastSentAt, spend } = verificationTokenRepository;
        jest.spyOn(verificationTokenRepository, 'lastSentAt').mockImplementationOnce(
            resendHold.after(lastSentAt)
        );
        const resending = api()
            .post('/account/email-change/resend')
            .set('Authorization', thief)
            .then((response) => response.status);
        await resendHold.reached;

        // The undo, past its purge of the pending links and not yet spent.
        const undoHold = gated();
        jest.spyOn(verificationTokenRepository, 'spend').mockImplementationOnce(
            undoHold.before(spend)
        );
        const undoing = undoPlanted();
        await undoHold.reached;
        resendHold.release();
        await expect(resending).resolves.toBe(200);

        // The confirmation of the resent link, holding its copy of the account.
        const confirmHold = gated();
        const find = accountUserService.findByIdWithCredentials;
        jest.spyOn(accountUserService, 'findByIdWithCredentials').mockImplementationOnce(
            confirmHold.after(find)
        );
        const confirming = api()
            .post('/account/email-change/confirm')
            .send({ token: tokenOfLast('account.verify-request') })
            .then((response) => response.status);
        await confirmHold.reached;

        // Confirm between the undo's commit and its clean-up, which is the one delete with no session.
        const cleanupHold = gated();
        const { removeOfTypes } = verificationTokenRepository;
        jest.spyOn(verificationTokenRepository, 'removeOfTypes').mockImplementation((...args) =>
            args[2] ? removeOfTypes(...args) : cleanupHold.before(removeOfTypes)(...args)
        );
        undoHold.release();
        await cleanupHold.reached;
        confirmHold.release();

        await expect(confirming).resolves.toBe(422);
        cleanupHold.release();
        await expect(undoing).resolves.toBe(204);
        expect(await addressesOf(user.id)).toMatchObject({ email: 'before@example.com' });
    });
});

/** How many `account.sessions_revoked` rows are stored. */
const revokeRows = () => outboxEventModel.countDocuments({ name: 'account.sessions_revoked' });

describe('email change undo link, the revoke row', () => {
    it('leaves the address and the link as they were, and still ends the sessions, when it cannot be written', async () => {
        const user = await changedAccount();
        const login = await api()
            .post('/account/login')
            .send({ email: user.email, password: PLAIN_PASSWORD });
        jest.spyOn(outboxEventModel, 'create').mockRejectedValueOnce(connectionReset());

        const failed = await api().post('/account/email-change/undo').send({ token: 'undo-me' });

        expect(failed.status).toBeGreaterThanOrEqual(500);
        expect(await storedField(user.id, 'email')).toBe('new@example.com');
        expect(await holds(user.id, 'email-change-undo')).toBe(true);
        const refresh = await api()
            .post('/account/refresh')
            .set('Cookie', cookieHeader(login, '__Host-session'));
        expect(refresh.status).toBe(401);
        expect(await revokeRows()).toBe(1);
    });

    it('announces once when a transient error runs the transaction again', async () => {
        const user = await changedAccount();
        // Fails after the revoke row of the first attempt was written: the abort takes it back.
        jest.spyOn(userRepository, 'save').mockRejectedValueOnce(transientFailure());

        const response = await api().post('/account/email-change/undo').send({ token: 'undo-me' });

        expect(response.status).toBe(204);
        expect(await storedField(user.id, 'email')).toBe('old@example.com');
        expect(await revokeRows()).toBe(1);
    });
});

describe('email change undo link racing a confirmation', () => {
    it('restores the old address when the change was confirmed after the link was found', async () => {
        const user = await createUser({ email: 'before@example.com', verifiedAt: new Date() });
        await userRepository.updateMany(
            { _id: user.id },
            { $set: { pendingEmail: 'after@example.com' } }
        );
        await plantToken(user.id, 'email-change-undo', 'undo-me');
        // The thief confirms between the undo's lookup (still pending) and its transaction.
        const { spend } = verificationTokenRepository;
        jest.spyOn(verificationTokenRepository, 'spend').mockImplementationOnce((...args) =>
            userRepository
                .updateMany(
                    { _id: user.id },
                    {
                        $set: { email: 'after@example.com', previousEmail: 'before@example.com' },
                        $unset: { pendingEmail: '' }
                    }
                )
                .then(() => spend(...args))
        );

        const response = await api().post('/account/email-change/undo').send({ token: 'undo-me' });

        expect(response.status).toBe(204);
        expect(await addressesOf(user.id)).toMatchObject({ email: 'before@example.com' });
    });
});

describe('account restore link', () => {
    it('stays live when the write fails, and works on retry', async () => {
        const user = await lockedAccount('locked@example.com');
        await plantToken(user.id, 'account-restore', 'restore-me');
        jest.spyOn(userRepository, 'restoreScheduledDeletion').mockRejectedValueOnce(
            connectionReset()
        );

        const failed = await api().post('/account/restore').send({ token: 'restore-me' });

        expect(failed.status).toBeGreaterThanOrEqual(500);
        expect(await holds(user.id, 'account-restore')).toBe(true);
        expect(await storedField(user.id, 'deletedBy')).toBe('owner');

        const retried = await api().post('/account/restore').send({ token: 'restore-me' });

        expect(retried.status).toBe(204);
        expect(await storedField(user.id, 'deletedBy')).toBeUndefined();
    });

    it('refuses and burns the link once the grace ran out', async () => {
        const user = await lockedAccount('locked@example.com');
        await userRepository.updateMany(
            { _id: user.id },
            { $set: { purgeAt: new Date(Date.now() - 1000) } }
        );
        await plantToken(user.id, 'account-restore', 'restore-late');

        const response = await api().post('/account/restore').send({ token: 'restore-late' });

        expect(response.status).toBe(422);
        expect(await holds(user.id, 'account-restore')).toBe(false);
        expect(await storedField(user.id, 'deletedBy')).toBe('owner');
    });
});

describe('sign-in restore claim check', () => {
    it('stays live when the write fails, and works on retry', async () => {
        const user = await lockedAccount('claim@example.com');
        await plantToken(user.id, 'deletion-restore', 'claim-me', { amr: ['pwd'] });
        jest.spyOn(userRepository, 'restoreScheduledDeletion').mockRejectedValueOnce(
            connectionReset()
        );

        const failed = await api().post('/account/login/restore').send({ challenge: 'claim-me' });

        expect(failed.status).toBeGreaterThanOrEqual(500);
        expect(await holds(user.id, 'deletion-restore')).toBe(true);
        expect(await storedField(user.id, 'deletedBy')).toBe('owner');

        const retried = await api().post('/account/login/restore').send({ challenge: 'claim-me' });

        expect(retried.status).toBe(200);
        expect(await storedField(user.id, 'deletedBy')).toBeUndefined();
    });
});

describe('OAuth connect link', () => {
    const identity = { providerId: 'subject-1', email: 'oauth@example.com', emailVerified: true };

    it('stays live when the write fails, and works on retry', async () => {
        const user = await createUser({ email: 'oauth@example.com', verifiedAt: new Date() });
        const link = await startOAuthLink(user.id);
        jest.spyOn(userRepository, 'linkOAuthAccount').mockRejectedValueOnce(connectionReset());

        await expect(
            linkProviderToSignedInAccount(link, user.id, 'google', identity, sessionCallerContext)
        ).rejects.toThrow('ECONNRESET');

        expect(await holds(user.id, 'oauth-link')).toBe(true);
        expect((await storedField(user.id, 'oauthAccounts')) ?? []).toEqual([]);

        await linkProviderToSignedInAccount(
            link,
            user.id,
            'google',
            identity,
            sessionCallerContext
        );

        expect(await holds(user.id, 'oauth-link')).toBe(false);
        expect(await storedField(user.id, 'oauthAccounts')).toHaveLength(1);
    });

    it('answers already-linked when another account takes the identity during the write', async () => {
        const user = await createUser({ email: 'oauth@example.com', verifiedAt: new Date() });
        const other = await createUser({
            email: 'other@example.com',
            username: 'other',
            verifiedAt: new Date()
        });
        const link = await startOAuthLink(user.id);
        // The other account links the same identity after this attempt's ownership check.
        const linkAccount = userRepository.linkOAuthAccount;
        jest.spyOn(userRepository, 'linkOAuthAccount').mockImplementationOnce((...args) =>
            linkAccount(other.id, {
                provider: 'google',
                providerId: identity.providerId,
                connectedAt: new Date()
            }).then(() => linkAccount(...args))
        );

        await expect(
            linkProviderToSignedInAccount(link, user.id, 'google', identity, sessionCallerContext)
        ).rejects.toBeInstanceOf(OAuthIdentityTakenError);

        expect(await holds(user.id, 'oauth-link')).toBe(true);
    });

    it('does not burn the link for an attempt it refuses', async () => {
        const user = await createUser({ email: 'oauth@example.com', verifiedAt: new Date() });
        const link = await startOAuthLink(user.id);

        // A browser signed in as someone else: refused as expired, before any spend.
        await expect(
            linkProviderToSignedInAccount(
                link,
                'someone-else',
                'google',
                identity,
                sessionCallerContext
            )
        ).rejects.toThrow();

        expect(await holds(user.id, 'oauth-link')).toBe(true);
    });
});

describe('password reset link', () => {
    it('stays live when the write fails, and works on retry', async () => {
        const user = await createUser({ email: 'reset@example.com' });
        const before = await storedField(user.id, 'password');
        await plantToken(user.id, 'password', 'reset-me');
        const body = {
            token: 'reset-me',
            password: REPLACEMENT_PASSWORD,
            passwordConfirm: REPLACEMENT_PASSWORD,
            termsAccepted: true
        };
        jest.spyOn(userRepository, 'save').mockRejectedValueOnce(connectionReset());

        const failed = await api().post('/account/password/reset/confirm').send(body);

        expect(failed.status).toBeGreaterThanOrEqual(500);
        expect(await holds(user.id, 'password')).toBe(true);
        expect(await storedField(user.id, 'password')).toBe(before);

        const retried = await api().post('/account/password/reset/confirm').send(body);

        expect(retried.status).toBe(204);
        expect(await holds(user.id, 'password')).toBe(false);
        expect(await storedField(user.id, 'password')).not.toBe(before);
    });

    it('rolls the new password back when a LATER write of the same action fails', async () => {
        const user = await createUser({ email: 'reset@example.com' });
        const before = await storedField(user.id, 'password');
        await plantToken(user.id, 'password', 'reset-me');
        jest.spyOn(userRepository, 'bumpSessionEpoch').mockRejectedValueOnce(connectionReset());

        const failed = await api().post('/account/password/reset/confirm').send({
            token: 'reset-me',
            password: REPLACEMENT_PASSWORD,
            passwordConfirm: REPLACEMENT_PASSWORD,
            termsAccepted: true
        });

        expect(failed.status).toBeGreaterThanOrEqual(500);
        expect(await storedField(user.id, 'password')).toBe(before);
        expect(await holds(user.id, 'password')).toBe(true);
        const login = await api()
            .post('/account/login')
            .send({ email: user.email, password: PLAIN_PASSWORD });
        expect(login.status).toBe(200);
    });
});

describe('second-factor login challenge', () => {
    it('a failed spend leaves the challenge usable', async () => {
        const { user, backupCodes } = await armedAccount();
        const loaded = await userRepository.findByIdWithCredentials(user.id);
        const { challenge } = await buildLoginChallenge(loaded!, ['pwd']);
        jest.spyOn(verificationTokenRepository, 'spend').mockRejectedValueOnce(connectionReset());

        const failed = await api()
            .post('/account/login/2fa')
            .send({ challenge, code: backupCodes[0] });

        expect(failed.status).toBeGreaterThanOrEqual(500);
        expect(await holds(user.id, 'mfa-challenge')).toBe(true);

        // The first code was consumed by its own atomic write; the challenge is what survives.
        const retried = await api()
            .post('/account/login/2fa')
            .send({ challenge, code: backupCodes[1] });

        expect(retried.status).toBe(200);
        expect(await holds(user.id, 'mfa-challenge')).toBe(false);
    });
});
