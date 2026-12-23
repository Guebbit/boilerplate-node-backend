/**
 * @module
 * `POST /account/reauth` controller — thin HTTP adapter over `accountService.reauth`.
 * The answer to a `401 REAUTH_REQUIRED` challenge from `requireFreshAuth`.
 */

import type { Request, Response } from 'express';
import { ReauthBody } from '@api/schemas.zod';
import { successResponse } from '@infrastructure/http/response';
import { rejectDatabaseError } from '@infrastructure/http/errors';
import type { ReauthRequest, AuthTokens } from '@types';
import { accountService } from '../services';
import { reissueSession } from '../session/session';
import { StaleProofError } from '../session/mint-guard';
import { authReauthTotal } from '../metrics';
import { parseBody, refused } from '@infrastructure/http/controller';
import { callerContextOf } from '@infrastructure/http/request';

/**
 * POST /account/reauth — re-proves the caller (a password, or the code mailed to an account with
 * none) and re-mints their session with a fresh `auth_time`, without ending it. Reuses
 * `issueSession`, the same tail `postLogin` and `postPasswordChange` end with. The new session's
 * `amr` is only what THIS call proved: a code in the body earns `otp`, and nothing is carried over
 * from the login.
 */
export const postReauth = (
    request: Request<unknown, unknown, ReauthRequest>,
    response: Response
) => {
    /* Auth context is guaranteed by isAuth middleware */
    const { id, sessionEpoch } = request.authContext!;

    const parsed = parseBody(ReauthBody, request.body, response);
    if (!parsed) {
        authReauthTotal.inc({ status: 'failure' });
        return;
    }

    return accountService
        .reauth(id, parsed, callerContextOf(request))
        .then((result) => {
            if (refused(response, result)) {
                authReauthTotal.inc({ status: 'failure' });
                return;
            }

            /**
             * Unlike `postPasswordChange`'s own re-mint step, nothing durable has happened yet —
             * `accountService.reauth` only compared the password, it wrote nothing and revoked no
             * session. A failed re-mint here means the WHOLE point of this endpoint (a fresh
             * `auth_time`-bearing session, to clear a step-up challenge) did not happen, so it
             * must propagate to the outer `.catch` and answer 500 — a 200 with no token would
             * claim the challenge was cleared when it was not.
             */
            /**
             * The REQUEST's epoch, never the checked account's: a step-up that outlived a logout
             * everywhere must not mint a session on the new one. A caller no session carries
             * (a key, a token) has none, and so has nothing to continue.
             */
            if (sessionEpoch === undefined) throw new StaleProofError(id);
            return reissueSession(request, response, id, {
                amr: result.data.amr,
                epoch: sessionEpoch
            }).then((issued) => {
                authReauthTotal.inc({ status: 'success' });
                successResponse<AuthTokens>(response, issued, 200);
            });
        })
        .catch((error: unknown) => {
            authReauthTotal.inc({ status: 'failure' });
            rejectDatabaseError(response, 'postReauth', error);
        });
};
