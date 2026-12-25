/**
 * @module
 * `jwt` mode: a 10-minute access JWT the client holds in memory, plus a rotating refresh token in
 * an HttpOnly cookie, one `sessions` row per refresh token. The signing, rotation and reuse
 * detection live in `./jwt.ts`; this file is the adapter that puts them behind
 * {@link SessionStrategy}, so nothing above it knows tokens are involved.
 *
 * @see docs/modules/account-sessions.md#jwt-mode-two-tokens-two-lifetimes-two-homes
 */

import type { RememberTier } from '@types';
import type { Request, Response } from 'express';
import type { Types } from 'mongoose';
import { bearerOf, readSessionCookie } from '@kernel/cookies';
import type { Resolution, StreamWatch } from '@kernel/authentication';
import { logger } from '@infrastructure/adapters/logger';
import { hashToken } from '@infrastructure/security/hash-token';
import type { AuthContext, ResolveOptions } from '@types';
import { sessionRepository, type SessionRow } from '../repository';
import {
    startSession,
    continueSession,
    createAccessToken,
    rememberOfRefreshToken,
    verifyAccessToken,
    verifyRefreshToken,
    verifyRefreshWithRow,
    TokenRejection,
    type TokenData
} from './jwt';
import { createSessionCookie } from './cookies';
import { StaleProofError } from './mint-guard';
import { getCookieMaxAgeMilliseconds } from './config';
import { resolveProof } from './auth-context';
import { listSessions } from './listing';
import { looksLikeSessionId } from './session-id';
import { resolveInLiveFamily } from './family-liveness';
import type { IssuedSession, SessionRequest, SessionSnapshot, SessionStrategy } from './strategy';

/**
 * Mint a refresh token, set its cookies, and exchange it for an access token.
 *
 * @param response - the live response to set the refresh/logged cookies on
 * @param userId - whose session this is
 * @param amr - the proofs the session claims
 * @param remember - the tier, absent for a browser-session login
 * @param mint - {@link startSession} (guarded) for a login, {@link continueSession} for a re-mint
 * @param continued - what the replaced session carried, so the cookie lasts as long as it would have
 * @returns the access token to hand back in the body, and the refresh token behind it
 */
const mintSession = (
    response: Response,
    userId: string,
    amr: readonly string[],
    remember: RememberTier | undefined,
    mint: (
        id: string,
        amr: readonly string[],
        remember?: RememberTier,
        continued?: SessionSnapshot
    ) => Promise<string>,
    continued?: SessionSnapshot
): Promise<{ issued: IssuedSession; refreshToken: string }> =>
    mint(userId, amr, remember, continued).then((refreshToken) => {
        const maxAgeMs = cookieMaxAgeOf(remember, continued);
        createSessionCookie(response, refreshToken, maxAgeMs);
        return createAccessToken(refreshToken).then(
            (token) => ({ issued: { token }, refreshToken }),
            (error: unknown) => {
                /**
                 * The account ended its sessions between the mint's check and the access token's
                 * own: the session just stored is already dead, and the caller is told so.
                 */
                if (error instanceof TokenRejection && error.reason === 'revoked')
                    throw new StaleProofError(userId);
                throw error;
            }
        );
    });

/**
 * How long the session cookie lives: the tier's length for a new session, what is left of the
 * continued one otherwise. `undefined` stays a browser-session cookie.
 */
const cookieMaxAgeOf = (
    remember: RememberTier | undefined,
    continued: SessionSnapshot | undefined
): number | undefined =>
    remember && continued?.expiresAt
        ? Math.max(continued.expiresAt.getTime() - Date.now(), 1000)
        : getCookieMaxAgeMilliseconds(remember);

/**
 * Delete the refresh row a re-mint replaced, so a re-authentication leaves one live session
 * behind rather than two. A no-op when nothing was presented or a password change already
 * removed it. Its failure is logged, not raised: the new session exists, and a leftover old one
 * only expires on its own schedule.
 *
 * @param refreshToken - the refresh cookie the request carried, if any
 */
const retireRefreshToken = (refreshToken: string | undefined): Promise<void> =>
    refreshToken
        ? sessionRepository
              .removeByHash(hashToken(refreshToken))
              .then(() => undefined)
              .catch((error: unknown) => {
                  logger.warn({ message: 'Could not retire the replaced refresh token.', error });
              })
        : Promise.resolve();

/**
 * After a re-proof, delete every row of the session's family except the successor just stored.
 * Logged, not raised, like {@link retireRefreshToken}: the new session exists.
 */
const retireRestOfFamily = (
    userId: string,
    familyId: Types.ObjectId,
    successor: string
): Promise<void> =>
    sessionRepository
        .removeFamilyExcept(userId, String(familyId), hashToken(successor))
        .then(() => undefined)
        .catch((error: unknown) => {
            logger.warn({ message: 'Could not retire the replaced session rows.', error });
        });

/**
 * A sign-in on top of a live session ends that session, whole family included: the browser is no
 * longer using it. Stored-first like `reissue`; a failure is logged, the new session exists.
 *
 * @param refreshToken - the refresh cookie the request carried, if any
 */
const retirePresentedSession = (refreshToken: string | undefined): Promise<void> =>
    refreshToken
        ? sessionRepository
              .removeFamilyByHash(hashToken(refreshToken))
              .then(() => undefined)
              .catch((error: unknown) => {
                  logger.warn({
                      message: 'Could not retire the session this sign-in replaced.',
                      error
                  });
              })
        : Promise.resolve();

/**
 * What the caller's session carries (found by {@link sessionRowOf}) — its tier, family, start and expiry — so a
 * re-mint continues it instead of starting a fresh one. Read BEFORE the change that ends it: a
 * password change deletes the row. Without a live row of this account the answer is the tier alone.
 */
const snapshotOf = (
    request: SessionRequest,
    userId: string,
    followBearer = false
): Promise<SessionSnapshot> => {
    const credential = readSessionCookie(request);
    return rememberOfRefreshToken(credential, userId).then((remember) =>
        sessionRowOf(request, userId, credential, followBearer).then((row) => ({
            ...(remember && { remember }),
            ...(row?.mode === 'jwt' &&
                String(row.userId) === userId && {
                    familyId: row.familyId,
                    startedAt: row.startedAt,
                    expiresAt: row.expiresAt
                })
        }))
    );
};

/**
 * The session row a change continues: the refresh cookie's own row, else — only when asked
 * (`followBearer`) — the newest live row of the family the request's access token names by `sid`.
 * Without the fallback, a reauth from a client that sends only its access token would start a
 * second family and leave the first alive. A change that ends every session (a factor change)
 * does not ask: the token it was sent with must die with the rest.
 *
 * @param request - the request being served
 * @param userId - the account being changed
 * @param credential - the refresh cookie, when the request carries one
 * @param followBearer - whether to fall back to the access token's family
 */
const sessionRowOf = (
    request: SessionRequest,
    userId: string,
    credential: string | undefined,
    followBearer: boolean
): Promise<SessionRow | undefined> => {
    if (credential)
        return sessionRepository.findByHash(hashToken(credential)).then((row) => row ?? undefined);

    const bearer = followBearer ? bearerOf(request.headers.authorization) : undefined;
    if (!bearer) return Promise.resolve(undefined);

    return (
        verifyAccessToken(bearer)
            .then((claims) =>
                claims.sub === userId
                    ? sessionRepository.findLiveFamilyRow(userId, claims.sid, 'jwt', new Date())
                    : undefined
            )
            // A token that no longer verifies names no family: the change starts one, as before.
            .catch((error: unknown) => {
                if (error instanceof TokenRejection) return undefined;
                throw error;
            })
    );
};

/**
 * A claims resolver in the port's answer shape: a refused token becomes a `{ miss }`, a resolved
 * (or no-longer-existing) user becomes `{ ok }`, and anything else — an outage — still rejects, so
 * the guard can tell "your token is bad" from "we are down".
 */
const resolveWith =
    (verify: (token: string) => Promise<TokenData>) =>
    (token: string): Promise<Resolution<AuthContext | undefined>> =>
        verify(token)
            .then((claims) =>
                resolveProof(claims.sub, {
                    authTime: claims.auth_time,
                    amr: claims.amr,
                    epoch: claims.session_epoch
                })
            )
            .then(
                (ok): Resolution<AuthContext | undefined> => ({ ok }),
                (error: unknown): Resolution<AuthContext | undefined> => {
                    if (error instanceof TokenRejection) return { miss: error.reason };
                    throw error;
                }
            );

/**
 * The bearer's resolver: the token must verify, and the session family it names must still be
 * alive. The `sid` is ours (the signature vouches for it), so it is always a well-formed id.
 */
const resolveBearer = (
    token: string,
    options?: ResolveOptions
): Promise<Resolution<AuthContext | undefined>> =>
    verifyAccessToken(token).then(
        (claims) =>
            resolveInLiveFamily(
                claims.sub,
                claims.sid,
                'jwt',
                () =>
                    resolveProof(claims.sub, {
                        authTime: claims.auth_time,
                        amr: claims.amr,
                        epoch: claims.session_epoch
                    }),
                options
            ),
        (error: unknown): Resolution<AuthContext | undefined> => {
            if (error instanceof TokenRejection) return { miss: error.reason };
            throw error;
        }
    );

/**
 * The refresh cookie of an SSE stream. The connect verifies the token as any refresh use does;
 * the recheck then follows the token's FAMILY, because the next rotation supersedes this very
 * token and a stream must outlive that.
 */
const watchRefreshCookie = (token: string): Promise<Resolution<StreamWatch>> =>
    verifyRefreshWithRow(token).then(
        ({ data, row }) =>
            resolveProof(data.sub, {
                authTime: data.auth_time,
                amr: data.amr,
                epoch: data.session_epoch
            }).then((context): Resolution<StreamWatch> => ({
                ok: {
                    context,
                    recheck: () =>
                        resolveInLiveFamily(
                            data.sub,
                            String(row.familyId),
                            'jwt',
                            () =>
                                resolveProof(data.sub, {
                                    authTime: data.auth_time,
                                    amr: data.amr,
                                    epoch: data.session_epoch
                                }),
                            // A stream's recheck is not the person acting.
                            { passive: true }
                        )
                }
            })),
        (error: unknown): Resolution<StreamWatch> => {
            if (error instanceof TokenRejection) return { miss: error.reason };
            throw error;
        }
    );

/**
 * A `ses_…` id is the other mode's credential, left in the browser by a switch: stale, not forged,
 * so it is `revoked` (a stale-credential count) rather than a signature failure (a security event).
 */
const unlessOtherMode =
    <T>(resolve: (token: string, options?: ResolveOptions) => Promise<Resolution<T>>) =>
    (token: string, options?: ResolveOptions): Promise<Resolution<T>> =>
        looksLikeSessionId(token) ? Promise.resolve({ miss: 'revoked' }) : resolve(token, options);

/** The `jwt` adapter. */
export const jwtStrategy: SessionStrategy = {
    mode: 'jwt',
    /**
     * Beside refresh, logout and the provider-connect callback, the refresh cookie opens only an SSE
     * stream: every other route takes the access token as a bearer.
     */
    cookieAuthenticates: false,

    issue: (request, response, userId, { amr, remember, provedAt, epoch }) =>
        mintSession(response, userId, amr, remember, (id, proofs, tier) =>
            startSession(id, proofs, epoch, tier, provedAt)
        ).then(({ issued }) =>
            retirePresentedSession(readSessionCookie(request)).then(() => issued)
        ),

    snapshot: (request, userId) => snapshotOf(request, userId),

    reissue: (request: SessionRequest & Pick<Request, 'get'>, response, userId, options) => {
        const previous = readSessionCookie(request);
        const ready = options.snapshot
            ? Promise.resolve(options.snapshot)
            : snapshotOf(request, userId, true);
        return ready.then((snapshot) =>
            mintSession(
                response,
                userId,
                options.amr,
                snapshot.remember,
                (id, proofs, tier, continued) =>
                    continueSession(id, proofs, options.epoch, tier, continued),
                snapshot
            ).then(({ issued, refreshToken }) =>
                // The successor joined the family: drop its other rows, never the family.
                (snapshot.familyId
                    ? retireRestOfFamily(userId, snapshot.familyId, refreshToken)
                    : retireRefreshToken(previous)
                ).then(() => issued)
            )
        );
    },

    remint: (request, response, userId, { amr, epoch, snapshot }) =>
        (snapshot ? Promise.resolve(snapshot) : snapshotOf(request, userId))
            .then((snapshot) => {
                const { remember } = snapshot;
                const maxAgeMs = cookieMaxAgeOf(remember, snapshot);
                return continueSession(userId, amr, epoch, remember, snapshot).then(
                    (refreshToken): IssuedSession => {
                        createSessionCookie(response, refreshToken, maxAgeMs);
                        return {};
                    }
                );
            })
            .catch((error: unknown): IssuedSession => {
                logger.warn({
                    message: 'The session change succeeded, but the re-mint failed.',
                    userId,
                    error
                });
                return {};
            }),

    resolveBearer: unlessOtherMode(resolveBearer),
    resolveCookie: unlessOtherMode(resolveWith(verifyRefreshToken)),
    watchCookie: unlessOtherMode(watchRefreshCookie),

    credentialOf: readSessionCookie,

    list: (userId, credential) => listSessions('jwt', userId, credential)
};
