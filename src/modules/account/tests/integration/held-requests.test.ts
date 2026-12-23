/**
 * @module
 * A credential write applies only while the account holds the session epoch the request was made
 * under. Each case HOLDS a request after the route let it in and before its write, lets the owner
 * end the sessions, then releases it: the write is refused and the owner is left as they were.
 *
 * @see docs/modules/account-sessions-cookie.md#the-session-epoch
 */

import { connection } from 'mongoose';
import { generateKeyPair, SignJWT } from 'jose';
import { api, loginCompleting } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { cookieHeader } from '@tests/cookies';
import { freezeDate } from '@tests/clock';
import { gated } from '@tests/gate';
import { observePort } from '@tests/ports';
import { codeFor } from '@tests/totp';
import { armAuthenticator, TEST_AUTHENTICATOR_SECRET } from '@tests/authenticator';
import * as auditPort from '@infrastructure/observability/audit';
import { settleOutboxNudges } from '@kernel/outbox';
import {
    createUser,
    userRepository,
    PLAIN_PASSWORD,
    REPLACEMENT_PASSWORD
} from '@modules/users/tests/factories';
import { accountUserService } from '@modules/users/friends/account';
import {
    FRONTEND_ORIGIN,
    SESSION_MODES,
    signInAs,
    tokenRowsOf,
    type EndingCause
} from '../factories';
import { verificationTokenRepository } from '../../repository';
import { generateBackupCodes, generateBackupCodeSalt, hashBackupCodes } from '../../two-factor';
import { accountAuditActions } from '../../audit';

/* Replaced, not spied on — see `tests/support/ports.ts` for why. */
jest.mock('@infrastructure/observability/audit', () =>
    jest.requireActual<typeof import('@tests/ports')>('@tests/ports').auditPortMock()
);

/** Every queued mail's template, newest last. */
const mockOutbox: string[] = [];

jest.mock('@infrastructure/adapters/mailer', () => ({
    ...jest.requireActual<typeof import('@infrastructure/adapters/mailer')>(
        '@infrastructure/adapters/mailer'
    ),
    enqueueEmail: jest.fn((_envelope: unknown, template: string) => {
        mockOutbox.push(template);
        return Promise.resolve();
    })
}));

setupTestDb();

/** The client id the stubbed Google token is made for. */
const GOOGLE_CLIENT_ID = 'held-google-client';

/** The password the other session tries to set. */
const INTRUDER_PASSWORD = 'Intruder-password-9!';

/** One of the two session modes. */
type Mode = (typeof SESSION_MODES)[number];

/** A way the owner ends the sessions. */
type Ending = Extract<EndingCause, 'password-change' | 'logout-all'>;

/** A signed-in session: the headers its requests carry, and the cookie alone. */
type Session = Awaited<ReturnType<typeof signInAs>>;

/** The account a case acts on, with the two sessions that act. */
interface Stage {
    userId: string;
    email: string;
    /** The person who ends the sessions. */
    owner: Session;
    /** The session whose request is held. */
    other: Session;
    /** The account as stored before the held request was made. */
    before: Awaited<ReturnType<typeof stored>>;
}

/** One credential write, held on its way. */
interface HeldWrite {
    /** What the account needs before anybody signs in. */
    arrange?: (userId: string) => Promise<unknown>;
    /** Get the request ready, install the hold, and answer the call that sends it. */
    prepare: (
        stage: Stage,
        hold: ReturnType<typeof gated>
    ) => Promise<() => PromiseLike<{ status: number; headers: Record<string, unknown> }>>;
    /** The account is as the owner left it. */
    untouched: (stage: Stage) => Promise<void>;
    /** The audit action the refusal is recorded under. */
    audit: string;
}

/** A state-changing request as a browser would send it from the frontend; no body, no content type. */
const post = (path: string, session: Session, body?: object) => {
    const request = api().post(path).set('Origin', FRONTEND_ORIGIN).set(session.headers);
    return body ? request.send(body) : request;
};

/** The `DELETE` twin of {@link post}. */
const remove = (path: string, session: Session) =>
    api().delete(path).set('Origin', FRONTEND_ORIGIN).set(session.headers);

/** `POST /account/password`, on a session. */
const changePassword = (session: Session, from: string, to: string) =>
    post('/account/password', session, {
        currentPassword: from,
        password: to,
        passwordConfirm: to
    });

/** The headers of the session a password change re-minted for its caller. */
const renewedHeaders = (
    response: { body: { token?: string }; headers: Record<string, unknown> },
    mode: Mode
): Record<string, string> => {
    const cookie = cookieHeader(response, '__Host-session');
    return mode === 'jwt'
        ? { Authorization: `Bearer ${response.body.token!}`, Cookie: cookie }
        : { Cookie: cookie };
};

/** The account as the database holds it, credentials included. */
const stored = (userId: string) =>
    userRepository.findByIdWithCredentials(userId).then((user) => user!);

/** A code of the armed test authenticator. */
const totpCode = (stepsFromNow = 0) => codeFor(TEST_AUTHENTICATOR_SECRET, stepsFromNow);

/** Held once the current password was accepted. */
const PASSWORD_CHANGE: HeldWrite = {
    prepare: (stage, hold) => {
        const verify = accountUserService.verifyPassword;
        jest.spyOn(accountUserService, 'verifyPassword').mockImplementationOnce(hold.after(verify));
        return Promise.resolve(() =>
            changePassword(stage.other, PLAIN_PASSWORD, INTRUDER_PASSWORD)
        );
    },
    untouched: async (stage) => {
        const response = await loginCompleting(stage.email, INTRUDER_PASSWORD);
        expect(response.status).toBe(401);
    },
    audit: accountAuditActions.AUTH_PASSWORD_CHANGED
};

/** The methods that guard the account; a setup never confirmed is not one. */
const enrolledMethods = (user: Awaited<ReturnType<typeof stored>>) =>
    user.twoFactorMethods.filter((entry) => entry.enrolledAt);

/** Held once the setup code was claimed. */
const ARMING: HeldWrite = {
    prepare: async (stage, hold) => {
        const setup = await post('/account/2fa/methods/totp/setup', stage.other);
        const code = await codeFor((setup.body as { secret: string }).secret, 0);
        const claim = userRepository.claimTotpStep.bind(userRepository);
        jest.spyOn(userRepository, 'claimTotpStep').mockImplementationOnce(hold.after(claim));
        return () => post('/account/2fa/methods/totp/confirm', stage.other, { code });
    },
    untouched: async (stage) => {
        const user = await stored(stage.userId);
        expect(user.twoFactorEnabledAt).toBeUndefined();
        expect(enrolledMethods(user)).toEqual([]);
        expect(user.twoFactorBackupCodes).toEqual([]);
    },
    audit: accountAuditActions.AUTH_2FA_ENROLLED
};

/** Held once the address was found free. */
const EMAIL_CHANGE: HeldWrite = {
    prepare: (stage, hold) => {
        const taken = accountUserService.emailOrPendingEmailTaken;
        jest.spyOn(accountUserService, 'emailOrPendingEmailTaken').mockImplementationOnce(
            hold.after(taken)
        );
        return Promise.resolve(() =>
            post('/account/email-change', stage.other, { email: 'intruder@example.com' })
        );
    },
    untouched: async (stage) => {
        const user = await stored(stage.userId);
        expect(user.pendingEmail).toBeUndefined();
        const links = await tokenRowsOf(stage.userId);
        expect(links.filter((row) => row.type.startsWith('email-change'))).toEqual([]);
    },
    audit: accountAuditActions.AUTH_EMAIL_CHANGE_REQUESTED
};

/** Held before the lock's transaction opens. */
const DELETION: HeldWrite = {
    prepare: (stage, hold) => {
        const schedule = accountUserService.scheduleOwnDeletion;
        jest.spyOn(accountUserService, 'scheduleOwnDeletion').mockImplementationOnce(
            hold.before(schedule)
        );
        return Promise.resolve(() => remove('/account', stage.other));
    },
    untouched: async (stage) => {
        const user = await stored(stage.userId);
        expect(user.deletedAt).toBeUndefined();
        expect(user.purgeAt).toBeUndefined();
        const links = await tokenRowsOf(stage.userId);
        expect(links.filter((row) => row.type === 'account-restore')).toEqual([]);
    },
    audit: accountAuditActions.AUTH_ACCOUNT_DELETE_SCHEDULED
};

/** Hold a code-gated 2FA action after its code was accepted, before anything is written. */
const afterAcceptedCode = (hold: ReturnType<typeof gated>): void => {
    const reset = userRepository.resetMfaAttempts.bind(userRepository);
    jest.spyOn(userRepository, 'resetMfaAttempts').mockImplementationOnce(hold.after(reset));
};

/** The authenticator app still guards the account. */
const stillArmed = async (stage: Stage): Promise<void> => {
    const user = await stored(stage.userId);
    expect(user.twoFactorEnabledAt).toBeDefined();
    expect(user.twoFactorMethods.map((entry) => entry.method)).toEqual(['totp']);
};

/** A verified account with an authenticator app and one set of backup codes. */
const armedWithCodes = async (userId: string): Promise<string[]> => {
    await armAuthenticator(userId);
    const codes = generateBackupCodes();
    const salt = generateBackupCodeSalt();
    const user = await stored(userId);
    await accountUserService.persistTwoFactorWrite(user, {
        mintCodes: { salt, digests: hashBackupCodes(codes, salt) }
    });
    return codes;
};

/** Held before the swap's transaction opens. */
const REPLACE: HeldWrite = {
    arrange: (userId) => armAuthenticator(userId),
    prepare: async (stage, hold) => {
        const setup = await post('/account/2fa/methods/totp/setup', stage.other, {
            code: await totpCode()
        });
        const code = await codeFor((setup.body as { secret: string }).secret, 0);
        const transaction = connection.transaction.bind(connection);
        jest.spyOn(connection, 'transaction').mockImplementationOnce(hold.before(transaction));
        return () => post('/account/2fa/methods/totp/confirm', stage.other, { code });
    },
    // The app armed before the request is still the one that answers.
    untouched: async (stage) => {
        const user = await stored(stage.userId);
        const [entry] = user.twoFactorMethods;
        expect(entry.secret).toBe(stage.before.twoFactorMethods[0].secret);
    },
    audit: accountAuditActions.AUTH_2FA_ENROLLED
};

/** Removing the only factor. */
const REMOVE: HeldWrite = {
    arrange: (userId) => armAuthenticator(userId),
    prepare: async (stage, hold) => {
        const code = await totpCode();
        afterAcceptedCode(hold);
        return () => post('/account/2fa/methods/totp/remove', stage.other, { code });
    },
    untouched: stillArmed,
    audit: accountAuditActions.AUTH_2FA_DISABLED
};

/** Turning two-factor off. */
const DISABLE: HeldWrite = {
    arrange: (userId) => armAuthenticator(userId),
    prepare: async (stage, hold) => {
        const code = await totpCode();
        afterAcceptedCode(hold);
        return () => post('/account/2fa/disable', stage.other, { code });
    },
    untouched: stillArmed,
    audit: accountAuditActions.AUTH_2FA_DISABLED
};

/** Replacing the backup codes. */
const BACKUP_CODES: HeldWrite = {
    arrange: armedWithCodes,
    prepare: async (stage, hold) => {
        const code = await totpCode();
        afterAcceptedCode(hold);
        return () => post('/account/2fa/backup-codes', stage.other, { code });
    },
    untouched: async (stage) => {
        const user = await stored(stage.userId);
        expect([...user.twoFactorBackupCodes]).toEqual([...stage.before.twoFactorBackupCodes]);
    },
    audit: accountAuditActions.AUTH_2FA_BACKUP_CODES_REGENERATED
};

/** Held on the provider's callback, once the identity was looked up. */
const LINK: HeldWrite = {
    prepare: async (stage, hold) => {
        const signing = await generateKeyPair('RS256');
        const idToken = await new SignJWT({
            iss: 'https://accounts.google.com',
            aud: GOOGLE_CLIENT_ID,
            sub: 'intruder-subject',
            email: 'intruder@example.com',
            email_verified: true
        })
            .setProtectedHeader({ alg: 'RS256' })
            .setIssuedAt()
            .setExpirationTime('1h')
            .sign(signing.privateKey);
        jest.spyOn(globalThis, 'fetch').mockImplementation(() =>
            Promise.resolve(
                Response.json({ access_token: 'g', token_type: 'Bearer', id_token: idToken })
            )
        );
        const started = await post('/account/oauth/links/google', stage.other);
        const state = new URL(
            (started.body as { authorizeUrl: string }).authorizeUrl
        ).searchParams.get('state');
        const cookies = [
            stage.other.cookie,
            cookieHeader(
                started,
                '__Host-oauth_state',
                '__Host-oauth_verifier',
                '__Host-oauth_link'
            )
        ].join('; ');
        const find = accountUserService.findByOAuthIdentity;
        jest.spyOn(accountUserService, 'findByOAuthIdentity').mockImplementationOnce(
            hold.after(find)
        );
        return () =>
            api()
                .get(
                    `/account/oauth/google/callback?code=a-code&state=${state!}&iss=https%3A%2F%2Faccounts.google.com`
                )
                .set('Cookie', cookies);
    },
    untouched: async (stage) => {
        const user = await stored(stage.userId);
        expect([...user.oauthAccounts]).toEqual([]);
    },
    audit: accountAuditActions.AUTH_OAUTH_FAILED
};

/** Held before the link is removed. */
const UNLINK: HeldWrite = {
    arrange: (userId) =>
        userRepository.linkOAuthAccount(userId, {
            provider: 'google',
            providerId: 'linked-subject',
            connectedAt: new Date()
        }),
    prepare: (stage, hold) => {
        const unlink = userRepository.unlinkOAuthAccount.bind(userRepository);
        jest.spyOn(userRepository, 'unlinkOAuthAccount').mockImplementationOnce(
            hold.before(unlink)
        );
        return Promise.resolve(() => remove('/account/oauth/links/google', stage.other));
    },
    untouched: async (stage) => {
        const user = await stored(stage.userId);
        expect(user.oauthAccounts).toHaveLength(1);
    },
    audit: accountAuditActions.AUTH_OAUTH_UNLINKED
};

/** Held before the new link is issued. */
const RESEND: HeldWrite = {
    arrange: (userId) =>
        userRepository.updateMany(
            { _id: userId },
            { $set: { pendingEmail: 'pending@example.com' } }
        ),
    prepare: (stage, hold) => {
        const { issue } = verificationTokenRepository;
        jest.spyOn(verificationTokenRepository, 'issue').mockImplementationOnce(hold.before(issue));
        return Promise.resolve(() => post('/account/email-change/resend', stage.other));
    },
    untouched: async (stage) => {
        const links = await tokenRowsOf(stage.userId);
        expect(links.filter((row) => row.type === 'email-change')).toEqual([]);
    },
    audit: accountAuditActions.AUTH_EMAIL_CHANGE_RESENT
};

/** A verified customer, the two signed-in sessions of its account. */
const stageFor = async (mode: Mode, arrange?: HeldWrite['arrange']): Promise<Stage> => {
    const user = await createUser({ verifiedAt: new Date() }, 'customer');
    await arrange?.(user.id);
    const owner = await signInAs(user.email, mode);
    const other = await signInAs(user.email, mode);
    const before = await stored(user.id);
    return { userId: user.id, email: user.email, owner, other, before };
};

/**
 * The owner ends the sessions, then the account must work for them: their password signs in, the
 * session they are left with reads it.
 */
const ownerEnds = async (ending: Ending, stage: Stage, mode: Mode) => {
    const response = await (ending === 'logout-all'
        ? remove('/account/sessions', stage.owner)
        : changePassword(stage.owner, PLAIN_PASSWORD, REPLACEMENT_PASSWORD));
    expect(response.status).toBeLessThan(300);
    const password = ending === 'logout-all' ? PLAIN_PASSWORD : REPLACEMENT_PASSWORD;
    return async () => {
        // The clock is frozen: a step the held request's own proof claimed would refuse this login.
        await userRepository.updateMany(
            { _id: stage.userId, 'twoFactorMethods.0': { $exists: true } },
            { $unset: { 'twoFactorMethods.$[].lastUsedStep': '' } }
        );
        const login = await loginCompleting(stage.email, password, {}, { arm: false });
        expect(login.status).toBe(200);
        const headers =
            ending === 'logout-all' ? renewedHeaders(login, mode) : renewedHeaders(response, mode);
        const read = await api().get('/account').set(headers);
        expect(read.status).toBe(200);
    };
};

/** Run one held write against one way of ending the sessions, and check what is left. */
const expectRefused = async (write: HeldWrite, ending: Ending, mode: Mode): Promise<void> => {
    const audit = observePort(auditPort.emitAuditEvent);
    const stage = await stageFor(mode, write.arrange);
    const hold = gated();
    const send = await write.prepare(stage, hold);
    const pending = Promise.resolve(send()).then((response) => response);
    await hold.reached;
    const ownerStillWorks = await ownerEnds(ending, stage, mode);
    await settleOutboxNudges();
    audit.mockClear();
    mockOutbox.length = 0;

    hold.release();
    const answered = await pending;
    await settleOutboxNudges();

    if (write === LINK) expect(answered.headers.location).toContain('error=link_expired');
    else expect(answered.status).toBe(401);
    expect(mockOutbox).toEqual([]);
    const events = audit.mock.calls.map(([event]) => `${event.action} ${event.outcome}`);
    expect(events).toContain(`${write.audit} failure`);
    expect(events).not.toContain(`${write.audit} success`);
    await write.untouched(stage);
    await ownerStillWorks();
};

describe.each(SESSION_MODES)('a credential write held on its way, in %s mode', (mode) => {
    beforeEach(() => {
        setEnvironment({
            NODE_SESSION_MODE: mode,
            NODE_CORS_ORIGIN: FRONTEND_ORIGIN,
            NODE_URL: 'https://api.example/',
            NODE_FRONTEND_URL: FRONTEND_ORIGIN,
            NODE_MAIL_TRANSPORT: 'outbox',
            NODE_OAUTH_GOOGLE_CLIENT_ID: GOOGLE_CLIENT_ID,
            NODE_OAUTH_GOOGLE_CLIENT_SECRET: 'held-google-secret'
        });
        freezeDate();
        mockOutbox.length = 0;
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    describe.each(['password-change', 'logout-all'] as const)('when a %s ends them', (ending) => {
        it.each([
            ['a password change', PASSWORD_CHANGE],
            ['arming an authenticator app', ARMING],
            ['an email-change request', EMAIL_CHANGE],
            ['an account deletion', DELETION]
        ])('refuses %s', async (_name, write) => {
            await expectRefused(write, ending, mode);
        });
    });

    it.each([
        ['replacing the authenticator app', REPLACE],
        ['removing a factor', REMOVE],
        ['turning two-factor off', DISABLE],
        ['new backup codes', BACKUP_CODES],
        ['connecting a provider', LINK],
        ['disconnecting a provider', UNLINK],
        ['a resend of the email-change link', RESEND]
    ])('refuses %s when a password change ends them', async (_name, write) => {
        await expectRefused(write, 'password-change', mode);
    });

    // Held INSIDE the transaction, after it read the account: the write conflicts and runs again.
    it.each(['password-change', 'logout-all'] as const)(
        'refuses the retry of a password change held in its transaction while a %s ends them',
        async (ending) => {
            await expectRefused(
                {
                    ...PASSWORD_CHANGE,
                    prepare: (stage, hold) => {
                        const set = accountUserService.setPassword;
                        jest.spyOn(accountUserService, 'setPassword').mockImplementationOnce(
                            hold.before(set)
                        );
                        return Promise.resolve(() =>
                            changePassword(stage.other, PLAIN_PASSWORD, INTRUDER_PASSWORD)
                        );
                    }
                },
                ending,
                mode
            );
        }
    );

    it.each(['password-change', 'logout-all'] as const)(
        'refuses the retry of an arming held in its transaction while a %s ends them',
        async (ending) => {
            await expectRefused(
                {
                    ...ARMING,
                    prepare: async (stage, hold) => {
                        const setup = await post('/account/2fa/methods/totp/setup', stage.other);
                        const code = await codeFor((setup.body as { secret: string }).secret, 0);
                        const bump = accountUserService.bumpSessionEpoch;
                        jest.spyOn(accountUserService, 'bumpSessionEpoch').mockImplementationOnce(
                            hold.before(bump)
                        );
                        return () =>
                            post('/account/2fa/methods/totp/confirm', stage.other, { code });
                    }
                },
                ending,
                mode
            );
        }
    );

    // One person, two tabs on one session: the first change wins, the second is refused.
    it('lets the first of two password changes win, and its session go on', async () => {
        const stage = await stageFor(mode);
        const tab = stage.owner;
        const hold = gated();
        const verify = accountUserService.verifyPassword;
        jest.spyOn(accountUserService, 'verifyPassword').mockImplementationOnce(hold.after(verify));
        const second = changePassword(tab, PLAIN_PASSWORD, INTRUDER_PASSWORD).then(
            (response) => response
        );
        await hold.reached;
        const first = await changePassword(tab, PLAIN_PASSWORD, REPLACEMENT_PASSWORD);
        hold.release();

        expect(first.status).toBe(200);
        const refused = await second;
        expect(refused.status).toBe(401);
        const renewed = renewedHeaders(first, mode);
        const read = await api().get('/account').set(renewed);
        expect(read.status).toBe(200);
        if (mode === 'cookie') return;

        // The frontend renews from the winner's cookie and sends the refused change again.
        const refreshed = await api()
            .post('/account/refresh')
            .set('Origin', FRONTEND_ORIGIN)
            .set('Cookie', renewed.Cookie);
        const bearer = { Authorization: `Bearer ${refreshed.body.token as string}` };
        const replayed = await api().post('/account/password').set(bearer).send({
            currentPassword: PLAIN_PASSWORD,
            password: INTRUDER_PASSWORD,
            passwordConfirm: INTRUDER_PASSWORD
        });

        expect(replayed.status).toBe(422);
        expect(JSON.stringify(replayed.body)).toContain('If you changed it recently');
    });

    /*
     * A sign-in that spends a code moves no epoch, so the epoch read cannot see it. The factor write
     * is planned from the copy loaded before it: what it did not change, it must not send back.
     */
    it('keeps a backup code a sign-in spent while a factor write was held', async () => {
        const user = await createUser({ verifiedAt: new Date() }, 'customer');
        const codes = await armedWithCodes(user.id);
        const armed = await stored(user.id);
        armed.twoFactorMethods.push({ method: 'email', enrolledAt: new Date() });
        await accountUserService.persistTwoFactorWrite(armed);
        const owner = await signInAs(user.email, mode);
        const hold = gated();
        afterAcceptedCode(hold);
        const removal = post('/account/2fa/methods/email/remove', owner, { code: codes[0] }).then(
            (response) => response
        );
        await hold.reached;

        const first = await api()
            .post('/account/login')
            .send({ email: user.email, password: PLAIN_PASSWORD });
        const signedIn = await api()
            .post('/account/login/2fa')
            .send({ challenge: (first.body as { challenge: string }).challenge, code: codes[1] });
        hold.release();

        expect(signedIn.status).toBe(200);
        const removed = await removal;
        expect(removed.status).toBe(200);
        // Both spent codes stay spent.
        const after = await stored(user.id);
        const salt = after.twoFactorBackupCodeSalt!;
        expect([...after.twoFactorBackupCodes].toSorted()).toEqual(
            hashBackupCodes(codes.slice(2), salt).toSorted()
        );
    });

    it('keeps the step a sign-in claimed while a factor write was held', async () => {
        const user = await createUser({ verifiedAt: new Date() }, 'customer');
        await armAuthenticator(user.id);
        const armed = await stored(user.id);
        armed.twoFactorMethods.push({ method: 'email', enrolledAt: new Date() });
        await accountUserService.persistTwoFactorWrite(armed);
        const owner = await signInAs(user.email, mode);
        const hold = gated();
        afterAcceptedCode(hold);
        const removal = post('/account/2fa/methods/email/remove', owner, {
            code: await totpCode()
        }).then((response) => response);
        await hold.reached;

        // The next step's code, inside the accepted skew.
        const later = await totpCode(1);
        const login = () =>
            api()
                .post('/account/login')
                .send({ email: user.email, password: PLAIN_PASSWORD })
                .then((first) =>
                    api()
                        .post('/account/login/2fa')
                        .send({
                            challenge: (first.body as { challenge: string }).challenge,
                            code: later
                        })
                );
        const signedIn = await login();
        hold.release();

        expect(signedIn.status).toBe(200);
        const removed = await removal;
        expect(removed.status).toBe(200);
        // Its step is still claimed: the same code does not sign in twice.
        const replayed = await login();
        expect(replayed.status).not.toBe(200);
    });
});
