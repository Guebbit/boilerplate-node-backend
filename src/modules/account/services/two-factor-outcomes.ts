/**
 * @module
 * What the two-factor flows say back: the audited outcome, the refusals, the out-of-band notices
 * and a method's public summary. Internal — no flow of its own.
 */

import { t } from '@infrastructure/i18n';
import { logger } from '@infrastructure/adapters/logger';
import { type TwoFactorMethodRecord, type UserDocument } from '@modules/users';
import { accountUserService } from '@modules/users/friends/account';
import {
    generateReject,
    generateRateLimited,
    generateSuccess,
    type ResponseSuccess,
    type ResponseReject
} from '@infrastructure/http/response';
import { isLostRace } from '@infrastructure/persistence/versioning';
import type { CallerContext } from '@types';
import { recordAudit, type AuditAction } from '@infrastructure/observability/audit';
import type { TwoFactorDelivery, TwoFactorMethodSummary } from '@types';
import {
    twoFactorBackupCodeUsedEmail,
    twoFactorChangedEmail,
    twoFactorLockedEmail,
    type BackupCodeUse,
    recipientLocale,
    greetableName,
    type TwoFactorChange
} from '../emails';
import { BACKUP_CODE_FACTOR } from '../audit';
import { sendAccountMail } from './mail';
import { resendTooSoon } from '../cooldown';
import { ERROR_CODES } from '@api/error-codes';
import {
    DELIVERED_CODE_RESEND_SECONDS,
    MFA_MAX_TOTAL_FAILURES,
    checkDeliveredCode,
    deliveryCooldownRemaining,
    lockLengthMs,
    orderedEntries,
    type TwoFactorMethodHandler
} from '../two-factor';
import { MINUTE_MS } from '@domain-primitives/time';

/**
 * The error code a client branches on to render a resend countdown rather than a generic 429.
 * Module-private like every other code in this app: a client reads it off the response, not off
 * an exported constant.
 */
const RESEND_TOO_SOON_CODE = ERROR_CODES.TWO_FACTOR_RESEND_TOO_SOON;

/**
 * Tell the account holder, out of band, that their second factors changed. Fire-and-forget: the
 * change already happened, and a queue that is briefly down must not turn it into an error.
 *
 * @param user - the account, carrying its address and locale
 * @param change - what happened
 * @param method - the factor concerned, for an add, replace or removal
 * @param context - the caller, whose locale is the fallback
 */
export const notifyChange = (
    user: UserDocument,
    change: TwoFactorChange,
    method: string,
    context: CallerContext
): void => {
    void sendAccountMail(
        user.email,
        twoFactorChangedEmail(
            recipientLocale(user.locale, context),
            greetableName(user, user.email),
            change,
            method
        )
    ).catch((error: unknown) => {
        logger.warn({ message: 'Could not queue a two-factor change notice.', error });
    });
};

/**
 * What a flow's proof turned out to be, filled in by the code check and read when the outcome is
 * audited: a mutable note, because the audit runs on the outcome's promise, after the check.
 */
export interface ProofNote {
    /** Whether the code that proved the caller was a backup code. */
    byBackupCode: boolean;
}

/**
 * Tell the account holder, out of band, that a backup code was just used. Fire-and-forget, like
 * {@link notifyChange}: the code is spent either way.
 *
 * @param user - the account, whose backup-code count already reflects the spend
 * @param context - the caller, whose locale is the fallback
 * @param use - whether the code signed in or re-checked
 */
export const notifyBackupCodeUsed = (
    user: UserDocument,
    context: CallerContext,
    use: BackupCodeUse
): void => {
    void sendAccountMail(
        user.email,
        twoFactorBackupCodeUsedEmail(
            recipientLocale(user.locale, context),
            greetableName(user, user.email),
            user.twoFactorBackupCodes.length,
            use
        )
    ).catch((error: unknown) => {
        logger.warn({ message: 'Could not queue a backup-code notice.', error });
    });
};

/**
 * Record one method-scoped 2FA action and pass the outcome through untouched. Both halves are
 * kept: a failed enrollment or disable is exactly what a stolen session looks like from here.
 */
export const audited = <TSuccess extends ResponseSuccess<unknown>>(
    outcome: Promise<TSuccess | ResponseReject>,
    context: CallerContext,
    action: AuditAction,
    method: string,
    proof?: ProofNote
): Promise<TSuccess | ResponseReject> =>
    outcome.then((result) => {
        recordAudit(context, {
            action,
            outcome: result.success ? 'success' : 'failure',
            // `factor`, not `backupCode`: the audit scrubber redacts any key containing "backupcode".
            metadata: { method, ...(proof?.byBackupCode && { factor: BACKUP_CODE_FACTOR }) }
        });
        return result;
    });

/**
 * Save what a miss spent: a miss can burn a delivered code's attempt budget, and dropping that
 * write is how an attempt ceiling silently becomes no ceiling at all. A miss that changed nothing
 * (a wrong or replayed TOTP) writes nothing, so a burst of them cannot collide with each other or
 * with the one right code among them. A write that finds the account gone is logged, not failed:
 * the per-account reservation, not this write, is what bounds the guessing.
 */
export const saveSpent = (user: UserDocument): Promise<void> =>
    (user.isModified()
        ? accountUserService.persistTwoFactorMethods(user).then(() => undefined)
        : Promise.resolve()
    ).catch((error: unknown) => {
        if (!isLostRace(error)) throw error;
        logger.warn({ message: 'A wrong-code write found the account already gone.', error });
    });

/** The rejection a wrong code earns, once {@link saveSpent} has saved what it spent. */
export const rejectWrongCode = (user: UserDocument): Promise<ResponseReject> =>
    saveSpent(user).then(() => generateReject(422, [t('account.two-factor.wrong-code')]));

/**
 * The rejection a code earns once the running total stopped the app and emailed codes: 422, never
 * a 429, because waiting does not help: the factors stay off until a backup code works or an email
 * undo leaves no app on.
 */
export const rejectFactorsOff = (): ResponseReject =>
    generateReject(422, [
        { code: ERROR_CODES.TWO_FACTOR_FACTORS_OFF, message: t('account.two-factor.factors-off') }
    ]);

/**
 * The rejection a locked account earns: 429, before any code was compared. The lock is a
 * per-account wrong-code budget, the same brake a login's own budgets use, so it answers with
 * their `RATE_LIMITED` code and a client already renders it.
 *
 * The wait is the lock's time left, read off the already loaded user.
 *
 * @param user - the account that was refused, as loaded before the reservation
 * @param now - the clock; a parameter so a test pins it
 */
export const rejectLocked = (user: UserDocument, now = new Date()): ResponseReject => {
    /**
     * A lock set by this very request, or by a concurrent one after this user was loaded, is not
     * on the document yet: the length the loaded running total implies is then the answer.
     */
    const lockedUntil = user.mfaLockedUntil;
    const retryAfter =
        lockedUntil && lockedUntil > now
            ? Math.max(1, Math.ceil((lockedUntil.getTime() - now.getTime()) / 1000))
            : lockLengthMs(user.mfaTotalFailures) / 1000;
    return generateRateLimited(retryAfter, {
        message: t('account.two-factor.locked', { minutes: Math.ceil(retryAfter / 60) })
    });
};

/**
 * Tell the account holder, out of band, that wrong codes just locked their 2FA checks. Fire-and-
 * forget, like {@link notifyChange}: the lock already holds.
 *
 * @param user - the account, as loaded before the reservation
 * @param context - the caller, whose locale is the fallback
 * @param total - the running total of wrong codes after the miss that locked, which decides both
 *   the wait the mail names and whether the app and emailed codes are now off
 */
export const notifyLocked = (user: UserDocument, context: CallerContext, total: number): void => {
    void sendAccountMail(
        user.email,
        twoFactorLockedEmail(
            recipientLocale(user.locale, context),
            greetableName(user, user.email),
            lockLengthMs(user.mfaTotalFailures) / MINUTE_MS,
            total >= MFA_MAX_TOTAL_FAILURES
        )
    ).catch((error: unknown) => {
        logger.warn({ message: 'Could not queue a two-factor lock notice.', error });
    });
};

/**
 * One method's public description — what a caller holding only a challenge is allowed to know.
 * Deliberately no `enrolledAt`: the login step is answered by someone who has proved a password
 * and nothing else, and when an account armed a factor is none of their business. `twoFactorStatus`
 * adds it for the authenticated owner.
 */
export const summarize = (
    handler: TwoFactorMethodHandler,
    user: UserDocument
): TwoFactorMethodSummary => {
    const target = handler.target(user);
    return {
        method: handler.name,
        delivers: handler.delivers,
        ...(target && { target }),
        ...(handler.delivers && { resendAfter: DELIVERED_CODE_RESEND_SECONDS })
    };
};

/** This flow's code and copy bound onto the shared builder, so both call sites stay one argument. */
export const tooSoon = (seconds: number): ResponseReject =>
    resendTooSoon(RESEND_TOO_SOON_CODE, t('account.two-factor.resend-too-soon'), seconds);

/** The account's armed factors, in the registry's own order rather than enrollment order. */
export const armedEntries = (user: UserDocument) =>
    orderedEntries(user.twoFactorMethods).filter(({ entry }) => entry.enrolledAt);

/** Whether the entry holds a delivered code that is unexpired and under its attempt ceiling. */
const hasLiveCode = (entry: TwoFactorMethodRecord): boolean => {
    const verdict = checkDeliveredCode(entry, '');
    return verdict === 'match' || verdict === 'miss';
};

/**
 * Deliver a code for one ARMED, delivered method of `user` — the send both the login challenge's
 * and a signed-in caller's endpoint make, so their refusals and their cooldown cannot drift. The
 * caller finds the account (and answers its own 401); this does the rest.
 *
 * An unarmed method and an unknown one answer alike (422), so a wrong guess teaches nothing. An
 * armed method that was used a moment ago answers the cooldown instead, so the caller does learn
 * that one is armed. The cooldown is enforced here, not only by the route's limiter, since these
 * doors send mail on a caller's say-so.
 *
 * With `pending`, a method whose enrolment is still pending is served too, while its code is live:
 * the enrolment screen's resend. A pending code that is gone, expired or burned answers "start
 * again". Only the signed-in door passes it; the login challenge stays armed-only.
 *
 * @param user - the account, loaded with its factors
 * @param method - the wire name of the method to deliver through
 * @param context - the caller; the mail needs its locale
 * @param options - `pending`: also serve a pending enrolment whose code is live
 */
export const deliverArmedCode = (
    user: UserDocument,
    method: string,
    context: CallerContext,
    { pending = false } = {}
): Promise<ResponseSuccess<TwoFactorDelivery> | ResponseReject> => {
    const armed = armedEntries(user).find(({ handler }) => handler.name === method);
    const target =
        armed ??
        (pending
            ? orderedEntries(user.twoFactorMethods).find(
                  ({ entry, handler }) => handler.name === method && entry.codeHash
              )
            : undefined);
    if (!target?.handler.send)
        return Promise.resolve(generateReject(422, [t('account.two-factor.not-delivered')]));

    if (!armed && !hasLiveCode(target.entry))
        return Promise.resolve(generateReject(422, [t('account.two-factor.setup-expired')]));

    const wait = deliveryCooldownRemaining(target.entry);
    if (wait > 0) return Promise.resolve(tooSoon(wait));

    return target.handler
        .send(user, target.entry, context)
        .then((delivery) =>
            accountUserService.persistTwoFactorMethods(user).then(() => generateSuccess(delivery))
        );
};
