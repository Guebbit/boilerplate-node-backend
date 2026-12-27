/**
 * @module
 * "This wasn't me": what the undo of an email change takes away, so that nothing the thief knows or
 * added still opens the account, and the one mail that gives the owner the way back in. Driven
 * through the routes, the way a thief and the owner would.
 *
 * @see docs/modules/account-proof-and-export.md#undo-reclaims
 */

import { Types } from 'mongoose';
import { api, loginBearer } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { gated } from '@tests/gate';
import { observePort } from '@tests/ports';
import { armAuthenticator } from '@tests/authenticator';
import { sessionCallerContext } from '@tests/callers';
import * as auditPort from '@infrastructure/observability/audit';
import { longUtcDateTime } from '@infrastructure/i18n';
import { outboxEventModel, settleOutboxNudges } from '@kernel/outbox';
import {
    createUser,
    userRepository,
    PLAIN_PASSWORD,
    REPLACEMENT_PASSWORD
} from '@modules/users/tests/factories';
import { accountUserService } from '@modules/users/friends/account';
import { accessService } from '@modules/access';
import { accountService } from '../../services';
import { sessionRepository } from '../../repository';
import { accountAuditActions } from '../../audit';
import { mintSession, sessionRowsOf, tokenRowsOf, SESSION_MODES } from '../factories';
import { OAUTH_ENVIRONMENT, STUB_GITHUB_ID, STUB_GOOGLE_ID, federatedSignIn } from '../federated';

/* Replaced, not spied on — see `tests/support/ports.ts` for why. */
jest.mock('@infrastructure/observability/audit', () =>
    jest.requireActual<typeof import('@tests/ports')>('@tests/ports').auditPortMock()
);

/** Every queued mail, newest last, and whether it asked for the urgent queue. */
const mockOutbox: {
    to?: string;
    template: string;
    data: Record<string, unknown>;
    urgent: boolean;
}[] = [];

jest.mock('@infrastructure/adapters/mailer', () => ({
    ...jest.requireActual<typeof import('@infrastructure/adapters/mailer')>(
        '@infrastructure/adapters/mailer'
    ),
    enqueueEmail: jest.fn(
        (
            envelope: { to?: string },
            template: string,
            data: Record<string, unknown>,
            options?: { urgent?: boolean }
        ) => {
            mockOutbox.push({ to: envelope.to, template, data, urgent: options?.urgent === true });
            return Promise.resolve();
        }
    )
}));

setupTestDb();

/** The owner's address. */
const OWNER = 'owner.address@example.com';

/** Where the thief moves the account. */
const THIEF = 'thief.address@example.com';

/** A second address of the thief's. */
const THIEF_AGAIN = 'thief.again@example.com';

/** One day, ms. */
const DAY = 86_400_000;

beforeEach(() => {
    setEnvironment({ NODE_MAIL_TRANSPORT: 'outbox', ...OAUTH_ENVIRONMENT });
    mockOutbox.length = 0;
});

afterEach(() => {
    jest.restoreAllMocks();
});

/** The status a request answered. */
const statusOf = (pending: PromiseLike<{ status: number }>): Promise<number> =>
    Promise.resolve(pending).then((response) => response.status);

/**
 * The token of the newest mail of one template.
 *
 * @throws {Error} when no link of that template was mailed
 */
const tokenOfLast = (template: string): string => {
    const mail = mockOutbox.findLast((queued) => queued.template === template);
    const token = /token=([^&]+)/.exec(String(mail?.data.linkUrl))?.[1];
    if (!token) throw new Error(`No ${template} link was mailed`);
    return token;
};

/**
 * The lines of the undo mail, as one string.
 *
 * @throws {Error} when no undo mail was queued
 */
const undoneLines = (): string => {
    const mail = mockOutbox.findLast((queued) => queued.template === 'account.email-change-undone');
    if (!mail) throw new Error('No undo mail was queued');
    return (mail.data.facts as string[]).join('\n');
};

/** `POST /account/email-change/undo` with a mailed token. */
const undo = (token: string) => api().post('/account/email-change/undo').send({ token });

/** `POST /account/login`. */
const signIn = (email: string, password = PLAIN_PASSWORD) =>
    api().post('/account/login').send({ email, password });

/** Set a new password with the link the undo mailed. */
const choosePassword = (token = tokenOfLast('account.email-change-undone')) =>
    api().post('/account/password/reset/confirm').send({
        token,
        password: REPLACEMENT_PASSWORD,
        passwordConfirm: REPLACEMENT_PASSWORD,
        termsAccepted: true
    });

/** The account as the database holds it, credentials included. */
const stored = (userId: string) =>
    userRepository.findByIdWithCredentials(userId).then((user) => user!);

/** The methods armed on the account, by name. */
const armedMethods = (userId: string) =>
    stored(userId).then((user) =>
        user.twoFactorMethods.filter((entry) => entry.enrolledAt).map((entry) => entry.method)
    );

/** The provider links stored on the account. */
const linksOf = (userId: string) => stored(userId).then(({ oauthAccounts }) => oauthAccounts);

/** How many sessions the account has open. */
const sessionCount = (userId: string) => sessionRowsOf(userId).then((rows) => rows.length);

/** Ask for the address to move, and hand back the two links that mails. */
const request = async (bearer: string, to = THIEF) => {
    const response = await api()
        .post('/account/email-change')
        .set('Authorization', bearer)
        .send({ email: to });
    expect(response.status).toBe(200);
    return {
        undoToken: tokenOfLast('account.email-change-notice'),
        confirmToken: tokenOfLast('account.verify-request')
    };
};

/** `POST /account/email-change/confirm`: the thief proves the new address. */
const confirm = async (token: string) => {
    expect(await statusOf(api().post('/account/email-change/confirm').send({ token }))).toBe(204);
};

/** A proved account whose address was asked to move, the change still waiting. */
const requested = async () => {
    const user = await createUser({ email: OWNER, verifiedAt: new Date() });
    const bearer = await loginBearer(OWNER);
    return { user, bearer, ...(await request(bearer)) };
};

/** The same, with the change confirmed: the account now holds {@link THIEF}. */
const changed = async () => {
    const stage = await requested();
    await confirm(stage.confirmToken);
    return stage;
};

/** Connect a stubbed provider identity, as the connect flow stores it. */
const linkProvider = (userId: string, provider: 'google' | 'github') =>
    userRepository.linkOAuthAccount(userId, {
        provider,
        providerId: provider === 'google' ? STUB_GOOGLE_ID : STUB_GITHUB_ID,
        connectedAt: new Date()
    });

/** Arm the emailed-code method, as its enrolment stores it. */
const armEmailedCodes = (userId: string) =>
    userRepository.updateMany(
        { _id: userId },
        {
            $push: {
                twoFactorMethods: {
                    _id: new Types.ObjectId(),
                    method: 'email',
                    enrolledAt: new Date()
                }
            },
            $set: { twoFactorEnabledAt: new Date() }
        }
    );

/** Give the account backup codes, and the wrong codes that stopped its factors. */
const runUpLockout = (userId: string) =>
    userRepository.updateMany(
        { _id: userId },
        {
            $set: {
                twoFactorBackupCodes: ['digest'],
                twoFactorBackupCodeSalt: 'salt',
                mfaFailures: 3,
                mfaTotalFailures: 100,
                mfaLockedUntil: new Date(Date.now() + DAY)
            }
        }
    );

/** Lock the account for deletion, as the owner's own request does. */
const scheduleDeletion = (userId: string, purgeAt: Date) =>
    userRepository.updateMany(
        { _id: userId },
        { $set: { deletedAt: new Date(), deletedBy: 'owner', purgeAt } }
    );

describe.each(SESSION_MODES)('the password after an undo, in %s mode', (mode) => {
    beforeEach(() => {
        setEnvironment({ NODE_SESSION_MODE: mode });
    });

    it.each(['confirmed', 'waiting', 'cancelled'] as const)(
        'no longer signs in when the change was %s, and the mailed link sets a new one',
        async (moment) => {
            const { bearer, confirmToken, undoToken } = await requested();
            if (moment === 'confirmed') await confirm(confirmToken);
            if (moment === 'cancelled')
                await api().delete('/account/email-change').set('Authorization', bearer);
            // The way in the thief still has.
            const current = moment === 'confirmed' ? THIEF : OWNER;
            expect(await statusOf(signIn(current))).toBe(200);

            expect(await statusOf(undo(undoToken))).toBe(204);

            expect(await statusOf(signIn(OWNER))).toBe(401);
            expect(undoneLines()).toContain('We cancelled your password too');
            expect(await statusOf(choosePassword())).toBe(204);
            expect(await statusOf(signIn(OWNER, REPLACEMENT_PASSWORD))).toBe(200);
        }
    );

    it('opens no session for a sign-in held after its password check while the undo commits', async () => {
        const { user, undoToken } = await changed();
        const hold = gated();
        const verify = accountUserService.verifyPassword;
        jest.spyOn(accountUserService, 'verifyPassword').mockImplementationOnce(hold.after(verify));
        const held = statusOf(signIn(THIEF));
        await hold.reached;

        expect(await statusOf(undo(undoToken))).toBe(204);
        hold.release();

        await expect(held).resolves.toBe(401);
        expect(await sessionRowsOf(user.id)).toEqual([]);
    });
});

describe('the mailed link', () => {
    it('survives a double click whose second request was held after its lookup', async () => {
        const { undoToken } = await changed();
        const hold = gated();
        const find = accountUserService.findByIdWithCredentials;
        jest.spyOn(accountUserService, 'findByIdWithCredentials').mockImplementationOnce(
            hold.after(find)
        );
        const second = statusOf(undo(undoToken));
        await hold.reached;

        expect(await statusOf(undo(undoToken))).toBe(204);
        hold.release();

        await expect(second).resolves.toBe(422);
        expect(await statusOf(choosePassword())).toBe(204);
    });

    it('keeps the hour of a reset link, not the life of a setup link', async () => {
        const { user, undoToken } = await changed();

        expect(await statusOf(undo(undoToken))).toBe(204);

        const rows = await tokenRowsOf(user.id);
        const link = rows.find(({ type }) => type === 'password');
        expect(link && link.expiresAt.getTime() - link.sentAt.getTime()).toBe(DAY / 24);
    });

    it('replaces a "Forgot password" link mailed to the thief seconds before', async () => {
        const { undoToken } = await changed();
        expect(await accountService.requestPasswordReset(THIEF, sessionCallerContext)).toBe(true);
        const thiefs = tokenOfLast('account.reset-request');

        expect(await statusOf(undo(undoToken))).toBe(204);

        expect(await statusOf(choosePassword(thiefs))).toBe(422);
        expect(await statusOf(choosePassword())).toBe(204);
    });

    it('is the one mail, urgent, to the restored address, with no notice beside it', async () => {
        const { user, undoToken } = await changed();
        await linkProvider(user.id, 'google');
        await armAuthenticator(user.id);
        mockOutbox.length = 0;

        expect(await statusOf(undo(undoToken))).toBe(204);
        await settleOutboxNudges();

        expect(mockOutbox.map(({ to, template, urgent }) => ({ to, template, urgent }))).toEqual([
            { to: OWNER, template: 'account.email-change-undone', urgent: true }
        ]);
    });

    it.each([
        [
            'the audit’s role read',
            () => jest.spyOn(accessService, 'rolesOf').mockRejectedValueOnce(new Error('down'))
        ],
        [
            'the session-row delete',
            () =>
                jest.spyOn(sessionRepository, 'removeAll').mockRejectedValueOnce(new Error('down'))
        ]
    ])('still goes out, and the undo answers, when %s fails after the commit', async (_, fail) => {
        const { undoToken } = await changed();
        mockOutbox.length = 0;
        const failing = fail();

        expect(await statusOf(undo(undoToken))).toBe(204);

        expect(failing).toHaveBeenCalled();
        expect(mockOutbox.map(({ template }) => template)).toEqual(['account.email-change-undone']);
        expect(await statusOf(choosePassword())).toBe(204);
        expect(await statusOf(signIn(OWNER, REPLACEMENT_PASSWORD))).toBe(200);
    });

    it('is not sent when the old address was taken (409), and the password still works', async () => {
        const { undoToken } = await changed();
        const taker = await createUser({ email: 'taker@example.com', username: 'taker' });
        await userRepository.updateMany({ _id: taker.id }, { $set: { email: OWNER } });
        mockOutbox.length = 0;

        expect(await statusOf(undo(undoToken))).toBe(409);

        expect(mockOutbox).toEqual([]);
        expect(await statusOf(signIn(THIEF))).toBe(200);
    });
});

describe('a sign-in provider connected to the account', () => {
    it('is disconnected whether it was connected before the request or after it', async () => {
        const user = await createUser({ email: OWNER, verifiedAt: new Date() });
        await linkProvider(user.id, 'google');
        const { undoToken, confirmToken } = await request(await loginBearer(OWNER));
        await confirm(confirmToken);
        await linkProvider(user.id, 'github');
        // Both open the account before the undo.
        const before = await sessionCount(user.id);
        await federatedSignIn('google', THIEF);
        await federatedSignIn('github', THIEF);
        expect(await sessionRowsOf(user.id)).toHaveLength(before + 2);
        const audit = observePort(auditPort.emitAuditEvent);

        expect(await statusOf(undo(undoToken))).toBe(204);

        await federatedSignIn('google', THIEF);
        await federatedSignIn('github', THIEF);
        expect(await sessionRowsOf(user.id)).toEqual([]);
        expect(await linksOf(user.id)).toEqual([]);
        expect(undoneLines()).toContain('Disconnected sign-in methods: Google, Github.');
        for (const via of ['google', 'github'])
            expect(audit).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: accountAuditActions.AUTH_OAUTH_UNLINKED,
                    metadata: expect.objectContaining({ via, reason: 'email-change-undo' })
                })
            );
    });

    it('leaves an account that never had a password one way in: the mailed link', async () => {
        const user = await createUser({ email: OWNER, verifiedAt: new Date() });
        await userRepository.updateMany({ _id: user.id }, { $unset: { password: '' } });
        await linkProvider(user.id, 'google');
        const { bearer } = await mintSession(user.id);
        const { undoToken, confirmToken } = await request(bearer);
        await confirm(confirmToken);

        expect(await statusOf(undo(undoToken))).toBe(204);

        expect(undoneLines()).not.toContain('password');
        expect(await statusOf(choosePassword())).toBe(204);
        expect(await statusOf(signIn(OWNER, REPLACEMENT_PASSWORD))).toBe(200);
    });
});

describe('a second factor on the account', () => {
    it.each(['once', 'and the thief asked again'] as const)(
        'loses an app armed after the first request (%s), with its codes and the lockout',
        async (moment) => {
            const stage = await requested();
            const { user } = stage;
            await armAuthenticator(user.id);
            let links = { undoToken: stage.undoToken, confirmToken: stage.confirmToken };
            if (moment === 'and the thief asked again') {
                // Signed in again, with the new app's code: a fresh proof the thief can give.
                const thief = await loginBearer(OWNER);
                await api().delete('/account/email-change').set('Authorization', thief);
                links = await request(thief, THIEF_AGAIN);
            }
            await runUpLockout(user.id);
            await confirm(links.confirmToken);
            const audit = observePort(auditPort.emitAuditEvent);

            expect(await statusOf(undo(links.undoToken))).toBe(204);

            const after = await stored(user.id);
            expect(after.twoFactorMethods).toEqual([]);
            expect(after.twoFactorEnabledAt).toBeUndefined();
            expect(after.authenticatorEnabledAt).toBeUndefined();
            expect(after.twoFactorBackupCodes).toEqual([]);
            expect(after.twoFactorBackupCodeSalt).toBeUndefined();
            expect([after.mfaFailures, after.mfaTotalFailures, after.mfaLockedUntil]).toEqual([
                0,
                0,
                undefined
            ]);
            expect(undoneLines()).toContain('We removed the authenticator app');
            expect(undoneLines()).not.toContain('still on');
            expect(audit).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: accountAuditActions.AUTH_2FA_DISABLED,
                    metadata: expect.objectContaining({
                        method: 'totp',
                        reason: 'email-change-undo'
                    })
                })
            );
            await choosePassword();
            const response = await signIn(OWNER, REPLACEMENT_PASSWORD);
            expect(response.body.token).toEqual(expect.any(String));
        }
    );

    it('clears the lockout with the app even when emailed codes stay armed', async () => {
        const { user, confirmToken, undoToken } = await requested();
        await armEmailedCodes(user.id);
        await armAuthenticator(user.id);
        await runUpLockout(user.id);
        await confirm(confirmToken);

        expect(await statusOf(undo(undoToken))).toBe(204);

        const after = await stored(user.id);
        expect(await armedMethods(user.id)).toEqual(['email']);
        expect([after.mfaFailures, after.mfaTotalFailures, after.mfaLockedUntil]).toEqual([
            0,
            0,
            undefined
        ]);
        expect(after.twoFactorBackupCodes).toEqual([]);
        expect(undoneLines()).toContain(
            'Emailed codes are still on: we send them to this address. Make new backup codes from your profile.'
        );
    });

    it.each(['waiting', 'confirmed'] as const)(
        'keeps emailed codes and gives them back to the owner, with the change %s',
        async (moment) => {
            const { user, confirmToken, undoToken } = await requested();
            await armEmailedCodes(user.id);
            await runUpLockout(user.id);
            if (moment === 'confirmed') await confirm(confirmToken);

            expect(await statusOf(undo(undoToken))).toBe(204);

            const after = await stored(user.id);
            expect([after.mfaFailures, after.mfaTotalFailures, after.mfaLockedUntil]).toEqual([
                0,
                0,
                undefined
            ]);
            expect(after.twoFactorBackupCodes).toEqual(['digest']);
            expect(await armedMethods(user.id)).toEqual(['email']);
            expect(undoneLines()).toContain(
                'Emailed codes are still on: we send them to this address. Make new backup codes from your profile.'
            );

            expect(await statusOf(choosePassword())).toBe(204);
            const login = await signIn(OWNER, REPLACEMENT_PASSWORD);
            const { challenge } = login.body as { challenge: string };
            expect(
                await statusOf(
                    api().post('/account/login/2fa/send').send({ challenge, method: 'email' })
                )
            ).toBe(200);
            const mail = mockOutbox.findLast(
                (queued) => queued.template === 'account.two-factor-code'
            );
            expect(
                await statusOf(
                    api().post('/account/login/2fa').send({ challenge, code: mail?.data.code })
                )
            ).toBe(200);
        }
    );

    it('keeps an app the owner had before, even one replaced after the request', async () => {
        const user = await createUser({ email: OWNER, verifiedAt: new Date() });
        await armAuthenticator(user.id);
        const { undoToken, confirmToken } = await request(await loginBearer(OWNER));
        // A replacement dates the entry anew; the account's first-armed date stays.
        await userRepository.updateMany(
            { _id: user.id },
            { $set: { 'twoFactorMethods.0.enrolledAt': new Date() } }
        );
        await runUpLockout(user.id);
        const { mfaLockedUntil } = await stored(user.id);
        await confirm(confirmToken);

        expect(await statusOf(undo(undoToken))).toBe(204);

        expect(await armedMethods(user.id)).toEqual(['totp']);
        expect(undoneLines()).toContain('An authenticator app is still on.');
        expect(await stored(user.id)).toMatchObject({ mfaTotalFailures: 100, mfaLockedUntil });
    });

    it('never takes a staff account’s app, only its providers', async () => {
        const user = await createUser({ email: OWNER, verifiedAt: new Date() }, 'manager');
        const bearer = await loginBearer(OWNER, PLAIN_PASSWORD, {}, { arm: false });
        const { undoToken, confirmToken } = await request(bearer);
        await armAuthenticator(user.id);
        await linkProvider(user.id, 'google');
        await runUpLockout(user.id);
        const { mfaLockedUntil } = await stored(user.id);
        await confirm(confirmToken);

        expect(await statusOf(undo(undoToken))).toBe(204);
        await settleOutboxNudges();

        expect(await linksOf(user.id)).toEqual([]);
        expect(await armedMethods(user.id)).toEqual(['totp']);
        expect(await stored(user.id)).toMatchObject({ mfaTotalFailures: 100, mfaLockedUntil });
        expect(
            await outboxEventModel.countDocuments({ name: 'account.authenticator_removed' })
        ).toBe(0);
    });
});

describe('a deletion scheduled on the account', () => {
    it('is named with its date, and the sign-in with the new password offers the restore', async () => {
        const { user, undoToken } = await changed();
        const purgeAt = new Date(Date.now() + 5 * DAY);
        await scheduleDeletion(user.id, purgeAt);

        expect(await statusOf(undo(undoToken))).toBe(204);

        expect(undoneLines()).toContain(longUtcDateTime('en', purgeAt));
        expect(await statusOf(choosePassword())).toBe(204);
        const response = await signIn(OWNER, REPLACEMENT_PASSWORD);
        expect(response.body.deletionPending).toBe(true);
    });

    it('is not named once its grace has run out', async () => {
        const { user, undoToken } = await changed();
        await scheduleDeletion(user.id, new Date(Date.now() - 1000));

        expect(await statusOf(undo(undoToken))).toBe(204);

        expect(undoneLines()).not.toContain('erased');
    });
});
