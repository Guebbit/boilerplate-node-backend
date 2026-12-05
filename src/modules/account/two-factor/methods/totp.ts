/**
 * @module
 * The TOTP handler: a device method, so it delivers nothing and its whole job is minting a
 * secret at setup and checking the six digits an authenticator app derives from it. The crypto
 * lives in `../totp.ts`; this file is only the registry adapter around it.
 */

import type { UserDocument } from '@modules/users';
import { extractErrorMessage } from '@guebbit/js-toolkit';
import { logger } from '@infrastructure/adapters/logger';
import { recordErrorOnActiveSpan } from '@infrastructure/observability/tracer';
import { authTwoFactorSecretUnreadableTotal } from '../../metrics';
import type { TwoFactorMethodHandler } from '../registry';
import { generateSecret } from 'otplib';
import { accountUserService } from '@modules/users/friends/account';
import { buildOtpauthUri, decryptTotpSecret, encryptTotpSecret, verifyTotpCode } from '../totp';

/**
 * Say, loudly enough for an alert, that a stored app secret could not be read, and answer that
 * nothing was compared. The secret itself never enters the log.
 */
const reportUnreadable = (user: UserDocument, error: unknown): Promise<'unread'> => {
    logger.error({
        message: 'An authenticator-app secret could not be decrypted; its code was not compared.',
        userId: user.id,
        error: extractErrorMessage(error, String(error))
    });
    recordErrorOnActiveSpan(error);
    authTwoFactorSecretUnreadableTotal.inc();
    return Promise.resolve('unread');
};

/**
 * An authenticator app holding a shared secret. Available everywhere and to everyone: it needs
 * no channel this deployment has to reach and no property this account has to prove.
 */
export const totpMethod: TwoFactorMethodHandler = {
    name: 'totp',
    delivers: false,
    available: () => true,
    eligibility: () => ({ enrollable: true }),
    target: () => undefined,

    setup: (user, entry) => {
        /**
         * otplib: a fresh base32 TOTP secret, one per enrollment attempt.
         * https://github.com/yeojz/otplib
         */
        const secret = generateSecret();
        // A hydrated subdocument always has its `_id` by now (`two-factor-enrollment.ts` pushes it first).
        entry.secret = encryptTotpSecret(secret, String(entry._id));
        return Promise.resolve({
            method: 'totp',
            delivers: false,
            secret,
            otpauthUri: buildOtpauthUri(secret, user.email)
        });
    },

    verify: (user, entry, code) => {
        if (!entry.secret) return Promise.resolve('unread');

        /**
         * An ARMED entry whose secret cannot be decrypted (a lost or swapped key) compares nothing
         * and lets the other factors be tried. An unarmed one (a `/confirm`) still throws: that is
         * the person's own enrolment and must not look like a wrong code.
         */
        const { secret: stored } = entry;
        return (
            Promise.resolve()
                // A throw from the decryption becomes a rejection the second handler below answers.
                .then(() => decryptTotpSecret(stored, String(entry._id)))
                .then(
                    (secret) =>
                        verifyTotpCode(secret, code, entry.lastUsedStep).then((result) => {
                            // `timeStep` is present whenever `valid` is: the type just cannot say so.
                            if (!result.valid || result.timeStep === undefined) return 'missed';
                            const { timeStep } = result;

                            /**
                             * The replay mark is a conditional write (only a LATER step wins), so two
                             * requests carrying one code cannot both pass: the loser is a wrong code.
                             * The in-memory entry follows, so the rest of this request sees the claimed
                             * step.
                             */
                            return accountUserService
                                .claimTotpStep(user.id, String(entry._id), timeStep)
                                .then((claimed) => {
                                    if (claimed) entry.lastUsedStep = timeStep;
                                    return claimed ? 'matched' : 'missed';
                                });
                        }),
                    // Only the decryption's rejection lands here: a failed claim above still propagates.
                    (error: unknown) => {
                        if (!entry.enrolledAt) throw error;
                        return reportUnreadable(user, error);
                    }
                )
        );
    }
};
