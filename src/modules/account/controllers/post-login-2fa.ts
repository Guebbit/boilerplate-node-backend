/**
 * @module
 * `POST /account/login/2fa` controller — the second step of a 2FA login: verifies the challenge
 * from `POST /account/login` and the caller's code, then mints the session exactly like
 * `postLogin` does for an account with no second factor.
 */

import type { Request, Response } from 'express';
import { LoginTwoFactorBody } from '@api/schemas.zod';
import type { LoginTwoFactorRequest, LoginTwoFactorOutcome } from '@types';
import { t } from '@infrastructure/i18n';
import { isRestorable } from '@modules/users';
import { twoFactorService } from '../services';
import { buildDeletionPending } from '../services/deletion-sign-in';
import { issueSession } from '../session/session';
import { withAccountView } from '../session/account-view';
import { rememberDevice } from '../session/device-cookie';
import { recordLoginSuccess } from '../session/login-observability';
import { authTwoFactorChallengeTotal } from '../metrics';
import { epochOf } from '../domain/epoch';
import { successResponse, rejectResponse } from '@infrastructure/http/response';
import { rejectDatabaseError } from '@infrastructure/http/errors';
import { parseBody, refused } from '@infrastructure/http/controller';
import { callerContextOf } from '@infrastructure/http/request';
import { readMfaChallengeCookie, destroyMfaChallengeCookie } from '../oauth/mfa-redirect';
import { AMR, withProofs } from '../domain/session-proof';
import { BACKUP_CODE_FACTOR } from '../audit';

/**
 * POST /account/login/2fa — the answer to the `{ mfaRequired: true, challenge }` response from
 * `POST /account/login`. The code may come from any armed factor, or be a backup code; which one
 * it was is the service's business, not this adapter's.
 *
 * `amr: ['pwd', 'otp']` on the resulting session is the whole payoff of carrying amr as an array:
 * every guard that later demands a second factor reads it off there, unchanged.
 */
export const postLoginTwoFactor = (
    request: Request<Record<string, string>, unknown, LoginTwoFactorRequest>,
    response: Response
) => {
    const parsed = parseBody(LoginTwoFactorBody, request.body, response);
    if (!parsed) {
        authTwoFactorChallengeTotal.inc({ status: 'failure' });
        return;
    }
    const { code, remember, transport } = parsed;
    /**
     * Omitted from the body: an OAuth-originated challenge was never sent to the client at all —
     * see `oauth/mfa-redirect.ts`. A password-originated one always has it in the body.
     */
    const challenge = parsed.challenge ?? readMfaChallengeCookie(request);
    if (!challenge) {
        authTwoFactorChallengeTotal.inc({ status: 'failure' });
        return rejectResponse(response, 401, [t('account.two-factor.challenge-invalid')]);
    }

    // The step-up clock: when the proof's check began.
    const provedAt = Date.now();

    return twoFactorService
        .verifyLoginChallenge(challenge, code, callerContextOf(request))
        .then((result) => {
            if (refused(response, result)) {
                authTwoFactorChallengeTotal.inc({ status: 'failure' });
                return;
            }

            const { user, amr, byBackupCode } = result.data;
            const userId = user._id.toString();

            /**
             * Deletion grace: the second factor passed, so the claim check goes back instead of a
             * session. The challenge is spent either way; the client restores or walks away.
             */
            if (isRestorable(user)) {
                return buildDeletionPending(user, withProofs(amr, AMR.otp)).then((pending) => {
                    authTwoFactorChallengeTotal.inc({ status: 'success' });
                    destroyMfaChallengeCookie(response);
                    successResponse<LoginTwoFactorOutcome>(response, pending, 200);
                });
            }

            const proofs = withProofs(amr, AMR.otp);
            // The challenge was refused unless the account still held the epoch it was made under.
            const epoch = epochOf(user);
            return issueSession(request, response, userId, {
                remember,
                amr: proofs,
                provedAt,
                epoch,
                transport
            }).then((issued) =>
                // `factor`, not `backupCode`: the audit scrubber redacts any key containing "backupcode".
                recordLoginSuccess(
                    request,
                    userId,
                    byBackupCode ? { factor: BACKUP_CODE_FACTOR } : undefined
                )
                    .then(() => withAccountView(issued, userId, { amr: proofs, provedAt, epoch }))
                    .then((body) => {
                        authTwoFactorChallengeTotal.inc({ status: 'success' });
                        destroyMfaChallengeCookie(response);
                        // The login is only complete here, so the browser becomes familiar here.
                        rememberDevice(request, response, user.email);
                        successResponse<LoginTwoFactorOutcome>(response, body, 200);
                    })
            );
        })
        .catch((error: unknown) => {
            authTwoFactorChallengeTotal.inc({ status: 'failure' });
            rejectDatabaseError(response, 'postLoginTwoFactor', error);
        });
};
