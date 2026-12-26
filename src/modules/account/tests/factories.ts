/**
 * @module
 * Test helpers for `sessions` and `verificationtokens`: plant a row whose plaintext the test knows,
 * and read the rows an account holds. Plain functions over the module's own models, so a suite in
 * another module reaches them here rather than through a repository the barrel does not publish.
 */

import { Types } from 'mongoose';
import type { Request, Response } from 'express';
import { hashToken } from '@infrastructure/security/hash-token';
import { asStub } from '@tests/stub';
import { api, loginCompleting } from '@tests/http';
import { cookieHeader } from '@tests/cookies';
import { gated } from '@tests/gate';
import {
    PLAIN_PASSWORD,
    REPLACEMENT_PASSWORD,
    userRepository
} from '@modules/users/tests/factories';
import { sessionModel, verificationTokenModel } from '../model';
import type { SessionDocument } from '../model';
import { sessionRepository, verificationTokenRepository } from '../repository';
import type { SessionRow, VerificationTokenRow } from '../repository';
import type { VerificationTokenType } from '../token-types';
import { SESSION_COOKIE } from '@kernel/cookies';
import { activeStrategy, type IssueOptions, type SessionRequest } from '../session/strategy';
import { AMR } from '../domain/session-proof';
import { epochOf } from '../domain/epoch';
import type { SessionMode } from '../session-mode';
import { revokeFor } from '../services/revocation';
import type { RevocationCause } from '../domain/revocation';
import { accountUserService } from '@modules/users/friends/account';
import { DAY_MS, HOUR_MS } from '@domain-primitives/time';

/** What a test may pin on a planted one-time token. */
export interface PlantedToken {
    /** How long it lives from now; negative plants an already-expired one. Defaults to an hour. */
    ttlMs?: number;
    /** When it was issued — what a resend cooldown measures from. Defaults to now. */
    sentAt?: Date;
    /** An MFA challenge's first-factor proof. */
    amr?: string[];
    /** A sign-in challenge's session epoch, ms; `0` unless pinned. */
    epoch?: number;
    /** The address an email-change link was mailed to. */
    address?: string;
}

/**
 * Store a one-time token whose plaintext the test chooses, through the same upsert a real issue
 * uses — so a one-live-link kind replaces whatever the account already holds.
 *
 * @param userId - the account
 * @param type - the kind
 * @param plaintext - the value the test will present as the link's token
 * @param options - lifetime, issue time and `amr`
 */
export const plantToken = (
    userId: string,
    type: VerificationTokenType,
    plaintext: string,
    { ttlMs = HOUR_MS, sentAt = new Date(), amr, epoch = 0, address }: PlantedToken = {}
): Promise<void> =>
    verificationTokenRepository.issue({
        userId,
        type,
        tokenHash: hashToken(plaintext),
        sentAt,
        expiresAt: new Date(Date.now() + ttlMs),
        ...(amr && { amr, epoch }),
        ...(address !== undefined && { address })
    });

/** What a test may pin on a planted session row. */
export interface PlantedSession {
    /** The session's public id; a fresh one when absent. */
    familyId?: string;
    /** `jwt` unless pinned. */
    mode?: SessionDocument['mode'];
    /** Lifetime from now; negative plants an expired one. Defaults to a day. */
    ttlMs?: number;
    /** When this sign-in began; now when absent. */
    startedAt?: Date;
    /** When a newer session replaced this one; set to plant an already-rotated row. */
    supersededAt?: Date;
    /** When the session was last used; set to plant an idle one. */
    lastUsedAt?: Date;
    /** The account's session epoch it lives under, ms; `0`, an account that never ended its sessions, unless pinned. */
    epoch?: number;
}

/**
 * Store a session row for a credential the test already holds. `purgeAt` follows the same rule a
 * real row's does: the expiry, or sooner for a superseded one when `supersededAt` is given with a
 * short window (pass the date; the test sets what it is checking).
 *
 * @param userId - the account
 * @param plaintext - the credential the test will present
 * @param options - what to pin
 */
export const plantSession = (
    userId: string,
    plaintext: string,
    {
        familyId,
        mode = 'jwt',
        ttlMs = DAY_MS,
        startedAt = new Date(),
        supersededAt,
        lastUsedAt,
        epoch = 0
    }: PlantedSession = {}
): Promise<SessionRow> => {
    const expiresAt = new Date(Date.now() + ttlMs);
    return sessionModel
        .create({
            userId: new Types.ObjectId(userId),
            familyId: familyId ? new Types.ObjectId(familyId) : new Types.ObjectId(),
            mode,
            tokenHash: hashToken(plaintext),
            epoch,
            startedAt,
            expiresAt,
            purgeAt: expiresAt,
            ...(supersededAt && { supersededAt }),
            ...(lastUsedAt && { lastUsedAt })
        })
        .then((row) => row.toObject<SessionRow>());
};

/**
 * Delete every session an account holds, the way a revocation does.
 *
 * @param userId - the account
 */
export const dropAllSessions = (userId: string): Promise<number> =>
    sessionRepository.removeAll(userId);

/**
 * Delete the one session a credential belongs to — a logout of that session.
 *
 * @param plaintext - the credential the test holds
 */
export const dropSessionOf = (plaintext: string): Promise<number> =>
    sessionRepository.removeByHash(hashToken(plaintext));

/**
 * Every session row an account holds, live or not — for a test asserting what a flow left behind.
 *
 * @param userId - the account
 */
export const sessionRowsOf = (userId: string): Promise<SessionRow[]> =>
    sessionModel
        .find({ userId: new Types.ObjectId(userId) })
        .sort({ _id: 1 })
        .lean<SessionRow[]>()
        .exec();

/**
 * Delete every session row whose `purgeAt` has passed — what the database's TTL monitor does about
 * once a minute, which a test cannot wait for. Reads the (possibly frozen) clock, like the code
 * under test does.
 */
export const reapDueSessions = (): Promise<number> =>
    sessionModel
        .deleteMany({ purgeAt: { $lte: new Date() } })
        .exec()
        .then(({ deletedCount }) => deletedCount);

/**
 * The digests of every session an account holds, oldest first.
 *
 * @param userId - the account
 */
export const sessionHashesOf = (userId: string): Promise<string[]> =>
    sessionRowsOf(userId).then((rows) => rows.map((row) => row.tokenHash));

/**
 * The digests of every one-time token an account holds, oldest first.
 *
 * @param userId - the account
 */
export const tokenHashesOf = (userId: string): Promise<string[]> =>
    tokenRowsOf(userId).then((rows) => rows.map((row) => row.tokenHash));

/**
 * The kinds of every one-time token an account holds, oldest first.
 *
 * @param userId - the account
 */
export const tokenTypesOf = (userId: string): Promise<string[]> =>
    tokenRowsOf(userId).then((rows) => rows.map((row) => row.type));

/**
 * The session row holding a credential, however dead.
 *
 * @param plaintext - the credential the test holds
 */
export const sessionRowFor = (plaintext: string): Promise<SessionRow | null> =>
    sessionRepository.findByHash(hashToken(plaintext));

/**
 * Every one-time token row an account holds, expired or not.
 *
 * @param userId - the account
 */
export const tokenRowsOf = (userId: string): Promise<VerificationTokenRow[]> =>
    verificationTokenModel
        .find({ userId: new Types.ObjectId(userId) })
        .sort({ _id: 1 })
        .lean<VerificationTokenRow[]>()
        .exec();

/**
 * Move a token's issue time into the past, so a resend cooldown has run out. Ageing the recorded
 * send rather than faking a clock: `sentAt` is what the cooldown reads.
 *
 * @param userId - the account
 * @param type - the kind
 * @param ageMs - how much older to make it
 */
export const ageTokenSend = (
    userId: string,
    type: VerificationTokenType,
    ageMs: number
): Promise<void> =>
    verificationTokenModel
        .updateOne(
            { userId: new Types.ObjectId(userId), type },
            [{ $set: { sentAt: { $subtract: ['$sentAt', ageMs] } } }],
            // `updatePipeline`: Mongoose refuses an array update unless told it is a pipeline.
            { updatePipeline: true }
        )
        .exec()
        .then(() => undefined);

/**
 * Delete every token of one kind an account holds — a test getting past a cooldown or a one-live
 * rule without waiting for it.
 *
 * @param userId - the account
 */
export const removeTokensOfKind = (userId: string, type: VerificationTokenType): Promise<void> =>
    verificationTokenRepository.removeOfTypes(userId, [type]);

/**
 * The token row of one kind an account holds, if any.
 *
 * @param userId - the account
 * @param type - the kind
 */
export const tokenRowOf = (
    userId: string,
    type: VerificationTokenType
): Promise<VerificationTokenRow | undefined> =>
    tokenRowsOf(userId).then((rows) => rows.find((row) => row.type === type));

/**
 * The session epoch an account holds now, as a login reads it: `0` when it never moved or the
 * account is gone.
 *
 * @param userId - whose epoch to read
 */
export const epochOfAccount = (userId: string): Promise<number> =>
    accountUserService.findByIdWithCredentials(userId).then((user) => (user ? epochOf(user) : 0));

/**
 * End an account's sessions for a cause, through the same door the real flows use.
 *
 * @param cause - why they end
 * @param userId - whose sessions to end
 */
export const endSessions = (cause: RevocationCause, userId: string): Promise<void> =>
    revokeFor(cause, userId);

/**
 * Hold the email undo at its restore, as a slow write would, until `release` is called. What the
 * undo's transaction wrote before it is not committed yet.
 *
 * @returns `arrived`, once the restore is reached, and `release`
 */
export const holdRestoreOpen = (): { arrived: Promise<undefined>; release: () => void } => {
    const hold = gated();
    const restore = accountUserService.restorePreviousEmail.bind(accountUserService);
    jest.spyOn(accountUserService, 'restorePreviousEmail').mockImplementationOnce(
        hold.before(restore)
    );
    return { arrived: hold.reached, release: hold.release };
};

/** A session opened straight through the active strategy, in whichever mode the suite runs. */
export interface MintedSession {
    /** `Authorization` for the session: the access token in `jwt` mode, the `ses_…` id in `cookie` mode. */
    bearer: `Bearer ${string}`;
    /** The session cookie as a `Cookie` header: the refresh token in `jwt` mode, the id in `cookie` mode. */
    cookie: string;
}

/**
 * Open a session for an account the way a login does, without a login's second factor check or a
 * password — what a suite wants when it needs a caller who proved ONLY what it says (`amr`), such
 * as the shape an OAuth callback leaves behind. Goes through `activeStrategy().issue`, so the
 * same line works in both session modes.
 *
 * @param userId - the account
 * @param options - what the login proved (`amr`, a password by default), and the rest of a login's own
 *   options; `epoch` defaults to the account's current one, as a login reads it
 */
export const mintSession = (
    userId: string,
    options: Partial<IssueOptions> = {}
): Promise<MintedSession> => {
    const cookies = new Map<string, string>();
    const response = asStub<Response>({
        cookie: (name: string, value: string) => {
            cookies.set(name, value);
        },
        clearCookie: () => undefined
    });
    const request = asStub<SessionRequest & Pick<Request, 'get'>>({
        cookies: {},
        headers: {},
        get: () => undefined
    });
    /**
     * `bearer` transport: `cookie` mode returns the id in the result; `jwt` mode ignores it,
     * returns its access token and puts the refresh token on the cookie stub above.
     */
    return (options.epoch === undefined ? epochOfAccount(userId) : Promise.resolve(options.epoch))
        .then((epoch) =>
            activeStrategy().issue(request, response, userId, {
                transport: 'bearer',
                amr: [AMR.password],
                provedAt: Date.now(),
                ...options,
                epoch
            })
        )
        .then((issued) => {
            const credential = issued.token ?? issued.sessionToken;
            const refresh = cookies.get(SESSION_COOKIE) ?? issued.sessionToken;
            if (!credential || !refresh)
                throw new Error('mintSession: the strategy issued nothing');
            return {
                bearer: `Bearer ${credential}` as const,
                cookie: `${SESSION_COOKIE}=${refresh}`
            };
        });
};

export { SESSION_MODES } from '../session-mode';

/**
 * A real login with the fixture password (a staff account answers its second step too): the headers a client presents next, in the shape the
 * mode gives them, and the cookie that renews them.
 *
 * @param email - the account
 * @param mode - the session mode the environment runs
 */
export const signInAs = (email: string, mode: SessionMode) =>
    loginCompleting(email, PLAIN_PASSWORD, {}).then((response) => {
        expect(response.status).toBe(200);
        const cookie = cookieHeader(response, '__Host-session');
        const headers: Record<string, string> =
            mode === 'jwt'
                ? { Authorization: `Bearer ${response.body.token as string}`, Cookie: cookie }
                : { Cookie: cookie };
        return { headers, cookie, response };
    });

/** The one frontend origin the suites that drive real sessions allow. */
export const FRONTEND_ORIGIN = 'https://app.example';

/** A person with the headers of a live session, as the routes that end sessions need them. */
export interface SessionOwner {
    id: string;
    email: string;
    headers: Record<string, string>;
}

/** The causes that end an account's sessions by a route a person uses. */
export type EndingCause = 'password-change' | 'password-reset' | 'logout-all' | 'email-change-undo';

/**
 * Fire the real route behind a cause, as the owner would, and answer its status. A reset and an
 * undo take a one-time link, planted here; a password change and a logout everywhere take the
 * owner's own session.
 *
 * @param cause - which route to take
 * @param owner - the account and the session that acts
 */
export const fireEndingRoute = (cause: EndingCause, owner: SessionOwner): Promise<number> => {
    const status = (pending: Promise<{ status: number }>) =>
        pending.then((response) => response.status);
    switch (cause) {
        case 'password-change': {
            return status(
                api()
                    .post('/account/password')
                    .set('Origin', FRONTEND_ORIGIN)
                    .set(owner.headers)
                    .send({
                        currentPassword: PLAIN_PASSWORD,
                        password: REPLACEMENT_PASSWORD,
                        passwordConfirm: REPLACEMENT_PASSWORD
                    })
            );
        }
        case 'logout-all': {
            return status(api().delete('/account/sessions').set(owner.headers));
        }
        case 'password-reset': {
            return plantToken(owner.id, 'password', 'reset-by-route', { ttlMs: HOUR_MS }).then(() =>
                status(
                    api().post('/account/password/reset/confirm').send({
                        token: 'reset-by-route',
                        password: REPLACEMENT_PASSWORD,
                        passwordConfirm: REPLACEMENT_PASSWORD,
                        termsAccepted: true
                    })
                )
            );
        }
        case 'email-change-undo': {
            return userRepository
                .updateMany({ _id: owner.id }, { $set: { previousEmail: 'old@example.com' } })
                .then(() =>
                    plantToken(owner.id, 'email-change-undo', 'undo-by-route', { ttlMs: HOUR_MS })
                )
                .then(() =>
                    status(
                        api().post('/account/email-change/undo').send({ token: 'undo-by-route' })
                    )
                );
        }
    }
};
