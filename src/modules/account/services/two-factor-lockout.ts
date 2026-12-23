/**
 * @module
 * Checking a code against an account's armed factors, behind the per-account wrong-code cap.
 * Every flow that asks for a code goes through here.
 */

import { t } from '@infrastructure/i18n';
import { type TwoFactorMethodRecord, type UserDocument } from '@modules/users';
import { accountUserService } from '@modules/users/friends/account';
import {
    generateSuccess,
    generateReject,
    type ResponseSuccess,
    type ResponseReject
} from '@infrastructure/http/response';
import { rejectDatabaseEnvelope } from '@infrastructure/http/errors';
import type { CallerContext } from '@types';
import { constantTimeEqual } from '@infrastructure/security/constant-time';
import {
    MFA_LOCK_POLICY,
    MFA_MAX_TOTAL_FAILURES,
    cleanTypedCode,
    hashBackupCode,
    type TwoFactorMethodHandler
} from '../two-factor';
import {
    armedEntries,
    notifyLocked,
    rejectFactorsOff,
    rejectLocked,
    rejectWrongCode,
    saveSpent,
    type ProofNote
} from './two-factor-outcomes';
import { withOwnAccount } from './caller';

/**
 * Spend a backup code, if the code is one. Backup codes recover the ACCOUNT, so they are
 * tried after every armed factor has declined — never before, or a stolen list would shadow a
 * working authenticator.
 *
 * `code` is scrypt'd once, under the account's own salt, then checked against EVERY stored digest
 * — never returning as soon as one matches — so the loop's own running time never says which
 * position (if any) matched. The spend itself is one conditional pull: of two requests carrying
 * the same code, only one takes it.
 */
const consumeBackupCode = (user: UserDocument, code: string): Promise<boolean> => {
    if (!user.twoFactorBackupCodeSalt) return Promise.resolve(false);

    const digest = hashBackupCode(code, user.twoFactorBackupCodeSalt);
    let matched = false;
    for (const stored of user.twoFactorBackupCodes)
        if (constantTimeEqual(stored, digest)) matched = true;

    return matched ? accountUserService.spendBackupCode(user, digest) : Promise.resolve(false);
};

/**
 * What walking the factors found: whether a code matched, whether the match was a backup code, and
 * whether a readable app or a live emailed code was actually compared (what the running total
 * counts a miss on).
 */
interface FactorWalk {
    matched: boolean;
    byBackupCode: boolean;
    compared: boolean;
}

/**
 * Walk the armed factors in order, stopping at the first that accepts `code`.
 * Recursive rather than a loop so the chain stays a chain — and strictly sequential either way,
 * because each handler mutates its own entry (a replay high-water mark, a burned code) and a
 * losing branch must not spend anything. A factor that could not be read does not stop the walk:
 * the next one is tried.
 *
 * @param compared - whether an earlier factor in the walk compared the code
 */
const verifyInOrder = (
    user: UserDocument,
    code: string,
    pending: { entry: TwoFactorMethodRecord; handler: TwoFactorMethodHandler }[],
    compared = false
): Promise<{ matched: boolean; compared: boolean }> => {
    if (pending.length === 0) return Promise.resolve({ matched: false, compared });
    const [next, ...rest] = pending;
    return next.handler
        .verify(user, next.entry, code)
        .then((check) =>
            check === 'matched'
                ? { matched: true, compared: true }
                : verifyInOrder(user, code, rest, compared || check === 'missed')
        );
};

/**
 * Try `code` against every armed factor, then against the backup codes — in that order, never the
 * other way round, or a stolen backup list would shadow a working authenticator. With the factors
 * stopped (`stopped`), only the backup codes are tried.
 */
const verifyAnyFactor = (user: UserDocument, code: string, stopped: boolean): Promise<FactorWalk> =>
    verifyInOrder(user, code, stopped ? [] : armedEntries(user)).then((walk) =>
        walk.matched
            ? { matched: true, byBackupCode: false, compared: true }
            : consumeBackupCode(user, code).then((spent) => ({
                  matched: spent,
                  byBackupCode: spent,
                  compared: walk.compared
              }))
    );

/**
 * What checking a code against an ARMED factor answered: it matched (`matched-by-backup-code` when
 * a backup code was spent), it did not, the account is locked (nothing was compared, or this very
 * miss locked it), or the running total stopped the app and emailed codes and the code was not a
 * backup code.
 */
export type FactorVerdict = 'matched' | 'matched-by-backup-code' | 'wrong' | 'locked' | 'off';

/**
 * A miss, after the code was compared: count it in the running total when something readable was
 * compared, and answer with the lock when this miss was the window's last, the stop when the
 * factors are off, or a plain wrong code.
 *
 * @param user - the account, as loaded before the reservation
 * @param context - the caller, whose locale is the fallback for the lock notice
 * @param miss - what the reservation and the walk found: `lockedNow` (this reservation set the
 *   lock), `stopped` (the running total had already stopped the factors) and `compared` (a
 *   readable app or a live emailed code was compared)
 */
const settleMiss = (
    user: UserDocument,
    context: CallerContext,
    miss: { lockedNow: boolean; stopped: boolean; compared: boolean }
): Promise<FactorVerdict> => {
    const { lockedNow, stopped, compared } = miss;
    return (
        compared
            ? accountUserService.countFactorMiss(user.id)
            : Promise.resolve(user.mfaTotalFailures)
    ).then((total) => {
        if (!lockedNow) return stopped ? 'off' : 'wrong';
        // The mail only follows a real miss: an unreadable app or a gone code is no guess.
        if (compared) notifyLocked(user, context, total);
        return 'locked';
    });
};

/**
 * Check `code` against the account's armed factors, behind the per-account wrong-code cap.
 *
 * The attempt is RESERVED first (one atomic write), then compared: a parallel burst cannot read
 * "under the cap" together. No reservation means locked, and nothing is compared. A right code
 * hands the counters back. Enrolment `/confirm` never comes through here: it checks a factor that
 * is not armed yet, so a miss there guards nothing.
 *
 * @param user - the account, carrying its credential fields
 * @param code - a code from any armed method, or an unused backup code, as typed
 * @param context - the caller, whose locale is the fallback for the lock notice
 */
export const verifyArmedFactor = (
    user: UserDocument,
    code: string,
    context: CallerContext
): Promise<FactorVerdict> =>
    accountUserService
        .reserveMfaAttempt(user.id, MFA_LOCK_POLICY)
        .then(({ reserved, lockedNow }) => {
            if (!reserved) return 'locked' as const;
            const stopped = user.mfaTotalFailures >= MFA_MAX_TOTAL_FAILURES;

            return verifyAnyFactor(user, cleanTypedCode(code), stopped).then((walk) =>
                walk.matched
                    ? accountUserService
                          .resetMfaAttempts(user.id)
                          .then(() => (walk.byBackupCode ? 'matched-by-backup-code' : 'matched'))
                    : settleMiss(user, context, { lockedNow, stopped, compared: walk.compared })
            );
        });

/**
 * Turn a {@link FactorVerdict} into the response: run `onMatch` for a right code, refuse a locked
 * account, answer the stop, and save what a miss spent for a wrong one. A miss that locked the
 * account saves what it spent too, before the lock is answered.
 *
 * @param onMatch - runs for a right code; told whether the match was a backup code
 */
export const settleVerdict = <TSuccess extends ResponseSuccess<unknown>>(
    verdict: FactorVerdict,
    user: UserDocument,
    onMatch: (byBackupCode: boolean) => Promise<TSuccess | ResponseReject>
): Promise<TSuccess | ResponseReject> => {
    switch (verdict) {
        case 'matched':
        case 'matched-by-backup-code': {
            return onMatch(verdict === 'matched-by-backup-code');
        }
        case 'locked': {
            return saveSpent(user).then(() => rejectLocked(user));
        }
        case 'off': {
            return Promise.resolve(rejectFactorsOff());
        }
        default: {
            return rejectWrongCode(user);
        }
    }
};

/**
 * Prove a second-factor code for a signed-in caller who is re-authenticating — the `otp` half of
 * `POST /account/reauth`. Behind the same per-account cap as every other check of an armed factor.
 * A right code is persisted here (a spent backup code, a TOTP step), so the caller has nothing
 * left to write.
 *
 * @param user - the account, carrying its credential fields
 * @param code - a code from any armed method, or an unused backup code
 * @param context - the caller, whose locale is the fallback for the lock notice
 * @returns success, saying whether the code was a backup code, when the code verified; 422 for a
 *   wrong code, for the stop, or for an account with no factor armed; 429 when the account is locked
 */
export const proveSecondFactor = (
    user: UserDocument,
    code: string,
    context: CallerContext
): Promise<ResponseSuccess<{ byBackupCode: boolean }> | ResponseReject> => {
    if (!user.twoFactorEnabledAt)
        return Promise.resolve(generateReject(422, [t('account.two-factor.not-enabled')]));

    return verifyArmedFactor(user, code, context).then((verdict) =>
        settleVerdict(verdict, user, (byBackupCode) =>
            accountUserService
                .persistTwoFactorMethods(user)
                .then(() => generateSuccess({ byBackupCode }))
        )
    );
};

/**
 * Load the caller, run a caller-specific `precondition` against them, then verify `code` against
 * any armed factor. `precondition` returns a rejection to short-circuit before spending a verify
 * attempt, or `undefined` to proceed; `onMatch` runs only once `code` actually verifies. The
 * three 2FA actions gated on the caller's OWN code — remove a method, disable the whole feature,
 * regenerate backup codes — share exactly this shape; only the guard and the mutation differ.
 *
 * @param userId - the caller
 * @param code - a code from any armed method, or an unused backup code
 * @param context - the caller, for the lock notice
 * @param precondition - a check specific to the caller, run before spending a verify attempt
 * @param onMatch - the mutation to run once `code` verifies
 * @param proof - noted whether the code was a backup code, for the audit row the caller records
 */
export const withVerifiedCode = <TSuccess extends ResponseSuccess<unknown>>(
    userId: string,
    code: string,
    context: CallerContext,
    precondition: (user: UserDocument) => ResponseReject | undefined,
    onMatch: (user: UserDocument) => Promise<TSuccess | ResponseReject>,
    proof?: ProofNote
): Promise<TSuccess | ResponseReject> =>
    withOwnAccount(userId, (user) => {
        const rejection = precondition(user);
        if (rejection) return rejection;

        return verifyArmedFactor(user, code, context).then((verdict) =>
            settleVerdict(verdict, user, (byBackupCode) => {
                if (proof) proof.byBackupCode = byBackupCode;
                return onMatch(user);
            })
        );
    }).catch((error: unknown) => rejectDatabaseEnvelope('auth', error));
