/**
 * @module
 * `POST /account/login` controller — checks credentials, then mints the session: a refresh token,
 * its cookies, and a short-lived access token. Success/failure metrics, audit and analytics are
 * emitted here rather than in the service — see the note below on why.
 */

import { RememberTier } from '@types';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { isRestorable } from '@modules/users';
import { accountService } from '../services';
import { buildDeletionPending } from '../services/deletion-sign-in';
import { buildLoginChallenge } from '../services/two-factor-challenge';
import { SESSION_TRANSPORTS } from '../session/strategy';
import { issueSession } from '../session/session';
import { withAccountView } from '../session/account-view';
import { rememberDevice } from '../session/device-cookie';
import { recordLoginFailure, recordLoginSuccess } from '../session/login-observability';
import { successResponse } from '@infrastructure/http/response';
import { rejectDatabaseError } from '@infrastructure/http/errors';
import { parseBody, refused } from '@infrastructure/http/controller';
import type { LoginRequest, LoginOutcome } from '@types';
import { AMR } from '../domain/session-proof';
import { StaleProofError } from '../session/mint-guard';
import { epochOf } from '../domain/epoch';

/** The "remember me" tiers the contract declares, checked against the enum the cookies use. */
const rememberSchema = z.object({
    remember: z.enum(RememberTier).optional(),
    transport: z.enum(SESSION_TRANSPORTS).optional()
});

/**
 * POST /account/login
 * Authenticate user.
 * Returns a short-lived access token and sets a long-lived refresh cookie.
 */
export const postLogin = (
    /**
     * `LoginRequest | undefined`, because express 5 leaves `request.body` UNDEFINED when no parser
     * matched the content-type — not `{}`, the way express 4 did. Declaring the truth is what
     * makes the guards below necessary rather than noise a lint rule would strip.
     */
    request: Request<Record<string, string>, unknown, LoginRequest | undefined>,
    response: Response
) => {
    /**
     * Passed whole, not parsed against `LoginBody` here. Three reasons, and only the first is
     * about answering uniformly — `accountService.login` parses anyway (an unknown field is its
     * 422 too), so this is not where a 422 is avoided.
     *
     * Uniform:     whether the ACCOUNT EXISTS. `login` compares against `DUMMY_PASSWORD_HASH` on
     *              a miss, so an unknown address costs the same hash round as a wrong password
     *              and both answer 401. That is the property worth protecting, and it holds.
     * Not uniform: the password's SHAPE. The service answers 422 for a malformed body, the way
     *              RFC 6749 §5.2 separates `invalid_request` from `invalid_grant`. All it exposes
     *              is `Password.minLength`, which `openapi.yaml` publishes; `PasswordNew`, for
     *              signup and reset, bounds the same length and nothing more.
     * Audit:       a 422 raised HERE would return before `recordLoginFailure` and drop the
     *              attempt from the trail. The service's 422 arrives after it, and is recorded.
     * Absent body: express 5 leaves `request.body` undefined when no parser matched. The `?? {}`
     *              below turns that into an ordinary empty body rather than a synchronous
     *              `TypeError` on `request.body?.remember`, so `accountService.login` reaches
     *              its own 422 the same way a JSON body missing both fields would.
     */
    const body: unknown = request.body ?? {};

    /**
     * `remember` IS parsed, and first: it is not a secret, so a 422 here tells a caller nothing
     * about the credentials — while an unknown tier must not slip through to become a cookie with
     * no lifetime at all.
     */
    const tier = parseBody(
        rememberSchema,
        { remember: request.body?.remember, transport: request.body?.transport },
        response
    );
    if (!tier) return;
    const { remember, transport } = tier;
    // The step-up clock: when the proof's check began.
    const provedAt = Date.now();

    return accountService
        .login(body)
        .then((result) => {
            if (refused(response, result)) {
                recordLoginFailure(request);
                return;
            }

            const { data } = result;
            const userId = data._id.toString();
            /**
             * 2FA branch: the password checked out, but the login is not complete — no
             * cookies, no access token, just a short-lived challenge naming this attempt and the
             * factors the caller may answer it with. Nothing is recorded as a login yet;
             * `postLoginTwoFactor` is what finishes it.
             */
            if (data.twoFactorEnabledAt) {
                return buildLoginChallenge(data, [AMR.password]).then((challenge) => {
                    successResponse<LoginOutcome>(response, challenge, 200);
                });
            }

            /**
             * Deletion-grace branch: the owner asked to delete this account and its grace has not
             * run out. No session and no login yet: a claim check goes back instead, and the
             * client decides to restore (`POST /account/login/restore`) or to walk away.
             */
            if (isRestorable(data)) {
                return buildDeletionPending(data, [AMR.password]).then((pending) => {
                    successResponse<LoginOutcome>(response, pending, 200);
                });
            }

            const amr = [AMR.password];
            /**
             * The epoch of the very document the password was checked on: a password change or a
             * logout everywhere that lands while the hash runs moves it, and the mint refuses.
             */
            const epoch = epochOf(data);
            return issueSession(request, response, userId, {
                amr,
                provedAt,
                epoch,
                remember,
                transport
            }).then((issued) =>
                recordLoginSuccess(request, userId)
                    .then(() => withAccountView(issued, userId, { amr, provedAt, epoch }))
                    .then((body) => {
                        /**
                         * A completed login marks this browser familiar for the account, so a
                         * lockout an attacker caused cannot keep the owner out.
                         */
                        rememberDevice(request, response, data.email);
                        successResponse<LoginOutcome>(response, body, 200);
                    })
            );
        })
        .catch((error: unknown) => {
            /**
             * Covers the credential check and the token/cookie steps after it. A failure in any of them is not a rejected login — the caller may well
             * have had the right password — so it must not be recorded as one. The exception is a
             * login whose password the account changed meanwhile: that password is not the
             * account's any more, which is a wrong one.
             */
            if (error instanceof StaleProofError) recordLoginFailure(request);
            rejectDatabaseError(response, 'postLogin', error);
        });
};
