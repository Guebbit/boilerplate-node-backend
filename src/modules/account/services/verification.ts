/**
 * @module
 * Email verification — issuing a token and sending the mail, in one place. Two KINDS of
 * verification share this mechanism — proving the address an account already has (signup, the
 * explicit re-send), and proving the address a `POST /account/email-change` request has asked for
 * — and every flow that starts either one calls this
 * and nothing else, so they cannot drift. Issuing replaces the SAME kind's previous token
 * atomically — not for security, since spending any of them proves the same mailbox, but so "the
 * newest email is the one that works" and a re-send never confuses the user.
 *
 * @see docs/modules/account.md#proving-an-address
 */

import type { ClientSession } from 'mongoose';
import { t } from '@infrastructure/i18n';
import { accountConfig } from '../config';
import { type UserDocument } from '@modules/users';
import { accountUserService } from '@modules/users/friends/account';
import {
    issueToken,
    tokenSentAt,
    findLiveToken,
    redeemLiveToken,
    spendThen,
    refuseLink,
    spendLiveToken
} from './tokens';
import { withTransaction } from '@infrastructure/runtime/database';
import { logger } from '@infrastructure/adapters/logger';
import { announceWithin, nudgeOutbox } from '@kernel/outbox';
import { verifyRequestEmail, recipientLocale, greetableName } from '../emails';
import { sendAccountMail } from './mail';
import { revokeFor, purgePendingLinks, sessionsRevokedAnnouncement } from './revocation';
import {
    EMAIL_VERIFY_TOKEN_TYPE,
    EMAIL_CHANGE_TOKEN_TYPE,
    EMAIL_CHANGE_UNDO_TOKEN_TYPE
} from '../token-types';

import { generateSuccess, generateReject } from '@infrastructure/http/response';
import { cooldownRemaining, resendTooSoon } from '../cooldown';
import { mailRecipientRefusal } from '../mail-budget';
import { ERROR_CODES } from '@api/error-codes';
import type { ResponseSuccess, ResponseReject } from '@infrastructure/http/response';
import type { CallerContext } from '@types';
import type { EmailVerificationRequested } from '@types';
import { recordAudit } from '@infrastructure/observability/audit';
import type { AuditAction } from '@infrastructure/observability/audit';
import { accountAuditActions } from '../audit';
import { emailChangeNext, emailChangeStateOf } from '../domain';
import { auditRefusedWrite, recordAccountAudit, withOwnAccount } from './caller';
import { StaleProofError } from '../session/mint-guard';
import { sessionEnded } from '../domain/epoch';

/**
 * Seconds between two verification emails for one account — what the client counts down before
 * re-enabling its Resend button. Longer than the 2FA code's 30 s: that one is a six-digit code
 * someone is typing right now, this one is a link that stays good for `NODE_EMAIL_VERIFY_TTL_MS`.
 */
export const VERIFY_RESEND_SECONDS = 60;

/** The two kinds a link here may be. A union of the constants, so a third one cannot be passed. */
type VerifyLinkType = typeof EMAIL_VERIFY_TOKEN_TYPE | typeof EMAIL_CHANGE_TOKEN_TYPE;

/**
 * Which address a token kind proves, and which frontend route its link points at — one lookup so
 * {@link mailVerificationLink} cannot drift between a token's TYPE and the mailbox it targets.
 */
const VERIFICATION_TARGETS: Record<
    VerifyLinkType,
    { route: 'verify' | 'email-change'; addressOf: (user: UserDocument) => string | undefined }
> = {
    [EMAIL_VERIFY_TOKEN_TYPE]: { route: 'verify', addressOf: (user) => user.email },
    [EMAIL_CHANGE_TOKEN_TYPE]: { route: 'email-change', addressOf: (user) => user.pendingEmail }
};

/**
 * Issue the one live link of this kind, replacing the previous one atomically, so "the newest email
 * is the one that works". Both kinds share a lifetime, tunable because the safe direction is
 * SHORTER and how long an unclaimed mailbox stays trustworthy is a deployment's call.
 *
 * A waiting email change ends with its undo link, so its confirmation link never outlives that.
 *
 * @param userId - the account
 * @param type - which address the link proves
 * @param options - `session`: the transaction the link commits with; `endsAt`: the latest moment
 *   the link may work to
 * @returns the plaintext token
 * @internal Mints a link for any account; only this module's flows may, so it stays off `accountService`.
 */
export const issueVerificationLink = (
    userId: string,
    type: VerifyLinkType,
    { session, endsAt }: { session?: ClientSession; endsAt?: Date } = {}
): Promise<string> => {
    const ttlMs = accountConfig().NODE_EMAIL_VERIFY_TTL_MS;
    return issueToken(
        userId,
        type,
        endsAt ? Math.min(ttlMs, endsAt.getTime() - Date.now()) : ttlMs,
        { session }
    );
};

/**
 * Enqueue the mail that carries an issued link.
 *
 * @param user - the account; must carry `pendingEmail` when `type` is {@link EMAIL_CHANGE_TOKEN_TYPE}
 * @param context - caller context; its `locale` is the fallback when the account has none
 * @param type - which address is being proven
 * @param token - the issued link's plaintext
 * @returns resolves when the job is queued — the send itself happens in the email worker
 */
export const mailVerificationLink = (
    user: UserDocument,
    context: CallerContext,
    type: VerifyLinkType,
    token: string
): Promise<void> => {
    const target = VERIFICATION_TARGETS[type];
    const address = target.addressOf(user);
    if (!address) return Promise.resolve();

    /**
     * The recipient's OWN language, exactly as the reset and delete emails choose theirs: the copy
     * is finished before the job is published, so the worker needs no locale at all.
     */
    const mail = verifyRequestEmail(
        recipientLocale(user.locale, context),
        greetableName(user, address),
        token,
        target.route
    );
    // Urgent: a token-bearing link the user is actively waiting on, not a notification.
    return sendAccountMail(address, mail, { urgent: true });
};

/**
 * Issue a fresh verification link for `user` and enqueue the email carrying it.
 * @param user - the account to verify
 * @param context - caller context; its `locale` is the fallback when the account has none
 * @returns resolves when the job is queued
 */
export const sendVerificationEmail = (user: UserDocument, context: CallerContext): Promise<void> =>
    issueVerificationLink(user.id, EMAIL_VERIFY_TOKEN_TYPE).then((token) =>
        mailVerificationLink(user, context, EMAIL_VERIFY_TOKEN_TYPE, token)
    );

/**
 * The explicit re-send, `POST /account/email-verification/resend`: a user asking for the mail.
 * A wrapper around {@link sendVerificationEmail} rather than an emit inside it: signup calls that
 * function too, and does not count as "a request" for this audit action.
 */
export const requestEmailVerification = (
    user: UserDocument,
    context: CallerContext
): Promise<void> =>
    sendVerificationEmail(user, context).then(() => {
        recordAudit(context, {
            action: accountAuditActions.AUTH_EMAIL_VERIFY_REQUESTED,
            outcome: 'success'
        });
    });

/**
 * Seconds still to wait before this account may ask for another verification email of `type`, or 0.
 *
 * The anchor is the live token's own `sentAt` — issuing a link replaces the kind's previous one,
 * so there is exactly one and it was minted by the last send.
 *
 * @param user - the account
 * @param type - which kind of token (and so which button) is asking
 * @returns seconds to wait, or 0 when a send may go ahead
 */
export const resendCooldownRemaining = (
    user: UserDocument,
    type: VerifyLinkType
): Promise<number> =>
    tokenSentAt(user.id, type).then((sentAt) => cooldownRemaining(sentAt, VERIFY_RESEND_SECONDS));

/**
 * The pacing every verification re-send shares: the cooldown first, then the recipient's mailbox
 * budget, and only then the send. The cooldown is a promise to a client's countdown button; the
 * budget protects a mailbox the caller chose, charged here rather than by a middleware.
 *
 * @param user - the account asking
 * @param type - which kind of link is being re-sent, and so which cooldown applies
 * @param recipient - the address the mail goes to
 * @param context - who asked; a budget refusal is counted against them
 * @param send - the send itself, run only when neither refuses
 * @returns the refusal, or what `send` answers
 */
const pacedSend = (
    user: UserDocument,
    type: VerifyLinkType,
    recipient: string,
    context: CallerContext,
    send: () => Promise<ResponseSuccess<EmailVerificationRequested>>
): Promise<ResponseSuccess<EmailVerificationRequested> | ResponseReject> =>
    resendCooldownRemaining(user, type).then((wait) =>
        wait > 0
            ? resendTooSoon(
                  ERROR_CODES.EMAIL_VERIFY_RESEND_TOO_SOON,
                  t('account.verify.resend-too-soon'),
                  wait
              )
            : mailRecipientRefusal(recipient, context).then<
                  ResponseSuccess<EmailVerificationRequested> | ResponseReject
              >((refusal) => refusal ?? send())
    );

/**
 * `POST /account/email-verification/resend` end to end: loads the caller's own account, refuses the three
 * states that can't be sent to, and sends. The refusals live here since
 * `requestEmailVerification` takes an already-loaded user and can't enforce its own precondition.
 * Unlike the reset request, there's no enumeration surface to blur: the caller is authenticated
 * and asking about their own account, so an already-verified one gets an honest 409, not a
 * soothing 200 that re-sends nothing.
 *
 * The cooldown is enforced HERE, not only in the route's limiter: `credentialLimiters` carries
 * `skipSuccessfulRequests`, so a success spends no budget — right for a login guess, wrong for a
 * button whose success is the expensive part, since each press publishes mail.
 */
export const requestEmailVerificationFor = (
    userId: string,
    context: CallerContext
): Promise<ResponseSuccess<EmailVerificationRequested> | ResponseReject> =>
    accountUserService.findByIdWithCredentials(userId).then((user) => {
        if (!user) return generateReject(404, [t('users.not-found')]);
        if (user.verifiedAt)
            return generateReject(409, [
                {
                    code: ERROR_CODES.EMAIL_ALREADY_VERIFIED,
                    message: t('account.verify.already-verified')
                }
            ]);

        // The recipient is the account's own stored address, so no body names it.
        return pacedSend(user, EMAIL_VERIFY_TOKEN_TYPE, user.email, context, () =>
            requestEmailVerification(user, context).then(() =>
                generateSuccess<EmailVerificationRequested>(
                    { resendAfter: VERIFY_RESEND_SECONDS },
                    200
                )
            )
        );
    });

/**
 * A resend writes only a link, so nothing conflicts with a change ending the sessions: read the
 * epoch again once the link exists, and take the link back before it is mailed. A request no
 * session carries (a personal token) has no epoch and skips this.
 *
 * @param userId - the caller's account
 * @param sessionEpoch - the request's
 * @param token - the link just issued
 * @throws {StaleProofError} when the sessions ended since the request was let in
 */
const withdrawIfSessionsEnded = (
    userId: string,
    sessionEpoch: number | undefined,
    token: string
): Promise<void> =>
    sessionEpoch === undefined
        ? Promise.resolve()
        : accountUserService.findByIdWithCredentials(userId).then((current) => {
              if (!current || !sessionEnded(sessionEpoch, current)) return;
              return withTransaction((session) =>
                  spendLiveToken(EMAIL_CHANGE_TOKEN_TYPE, token, session)
              ).then(() => {
                  throw new StaleProofError(userId);
              });
          });

/**
 * `POST /account/email-change/resend` end to end: mails the NEW (pending) address a fresh link and
 * nothing else — the old address was told once, when the change was requested, and hearing it
 * again reads like a takeover alert. A no-op (`resendAfter` 0, nothing sent, nothing audited) when
 * no change is pending, so a client need not read the profile first.
 *
 * Same cooldown as {@link requestEmailVerificationFor}, anchored on
 * the `email-change` token, since that is the one the last send minted.
 * {@link issueVerificationLink} replaces the previous link, so only the newest one ever confirms,
 * and {@link mailVerificationLink} sends it after the epoch check.
 *
 * @param userId - the caller's own account
 * @param context - caller context, for the mail's locale fallback and the audit record
 */
export const resendPendingEmailVerificationFor = (
    userId: string,
    context: CallerContext
): Promise<ResponseSuccess<EmailVerificationRequested> | ResponseReject> =>
    withOwnAccount(userId, (user) => {
        const { pendingEmail } = user;
        const state = emailChangeStateOf(user, new Date());
        if (emailChangeNext(state, 'resend') === undefined || !pendingEmail)
            return generateSuccess<EmailVerificationRequested>({ resendAfter: 0 }, 200);

        // The recipient is the stored pending address.
        return pacedSend(user, EMAIL_CHANGE_TOKEN_TYPE, pendingEmail, context, () =>
            issueVerificationLink(user.id, EMAIL_CHANGE_TOKEN_TYPE, { endsAt: user.emailUndoUntil })
                .then((token) =>
                    withdrawIfSessionsEnded(user.id, context.sessionEpoch, token).then(() =>
                        mailVerificationLink(user, context, EMAIL_CHANGE_TOKEN_TYPE, token)
                    )
                )
                .catch((error: unknown) =>
                    auditRefusedWrite(error, context, accountAuditActions.AUTH_EMAIL_CHANGE_RESENT)
                )
                .then(() => {
                    recordAudit(context, {
                        action: accountAuditActions.AUTH_EMAIL_CHANGE_RESENT,
                        outcome: 'success'
                    });
                    return generateSuccess<EmailVerificationRequested>(
                        { resendAfter: VERIFY_RESEND_SECONDS },
                        200
                    );
                })
        );
    });

/**
 * Marks the account's address proven. That is the whole of the vouching: the account is a
 * `customer` from its next request on, because the audience role is computed from `verifiedAt`
 * and there is no role to promote.
 *
 * Mutates `verifiedAt` on the document, unpersisted — the caller's own `save` covers it.
 * `password-reset.ts#markResetCompleted` is the one caller, and the reset passes that to
 * `passwordWrite` as `beforeSave`, so a verification lands in the same write as the new password —
 * a spent reset token proves the same mailbox a verify token does. `completeEmailVerification`/
 * `completeEmailChange` below do NOT call this: they call the equivalent `accountUserService` operation
 * directly, which mutates and persists in one step.
 *
 * @param user - the account whose address was just proven
 */
export const markVerified = (user: UserDocument): void => {
    user.verifiedAt = new Date();
};

/**
 * Record that `user`'s address has been proven — signup verification or an email change, whoever
 * calls this. Runs after the transaction that proved it has committed.
 * @param user - the account whose address was just proven
 * @param context - the caller context, for the audit record
 * @param action - which flow this proof completes
 * @returns `user`, unchanged — so callers can keep chaining on it
 */
const auditProvenAddress = (
    user: UserDocument,
    context: CallerContext,
    action: AuditAction
): Promise<UserDocument> =>
    recordAccountAudit(context, user.id, { action, outcome: 'success' }).then(() => user);

/**
 * The address an `email-change` link swaps in, or `undefined` when there is nothing to swap.
 * Defensive: `findLiveToken` only returns a holder of a live `email-change` token. Issuing one
 * always sets `pendingEmail` first, and cancelling one revokes it before clearing `pendingEmail`
 * (`cancelPendingEmailChange`) — the table refuses `confirm` outside a caller bug.
 *
 * Read ONCE, before the transaction: the swap edits `user` in place and the driver may run the
 * transaction again, by which time the copy no longer says "pending".
 *
 * @param user - the link's holder, loaded with credentials (`pendingEmail`)
 */
const swappableEmail = (user: UserDocument): string | undefined =>
    emailChangeNext(emailChangeStateOf(user, new Date()), 'confirm') === undefined
        ? undefined
        : user.pendingEmail;

/**
 * The write of an undo link: put the account back as it was before the change, and close its undo
 * window. While the change is still pending it is canceled; once the new address was confirmed the
 * previous one is restored.
 * Nothing to undo (the change was already canceled) is not an error: the account is as the caller
 * wants it.
 *
 * Reads the account INSIDE the transaction: whether the change was confirmed is decided from what
 * is stored now, not from a copy taken before the spend. A confirmation that lands between the
 * link's lookup and the spend must be restored, not skipped.
 *
 * @param userId - the link's holder
 * @param session - the transaction that also deletes the link
 * @returns the saved account, or `undefined` when it no longer exists
 * @throws a duplicate-key error when another account took the previous address since
 */
const undoWrite = (userId: string, session: ClientSession): Promise<UserDocument | undefined> =>
    accountUserService.findByIdWithCredentials(userId, session).then((fresh) => {
        if (!fresh) return undefined;

        fresh.emailUndoUntil = undefined;
        fresh.emailChangeRequestedAt = undefined;
        // Not by the date: the link was just found live, and a clock read later must not say otherwise.
        return fresh.previousEmail
            ? accountUserService.restorePreviousEmail(fresh, session)
            : accountUserService.cancelPendingEmail(fresh, session);
    });

/**
 * End the sessions for an undone email change and say so, inside the caller's transaction: the
 * epoch moves, and the `account.sessions_revoked` row carries the value stored.
 *
 * @param userId - the account
 * @param session - the transaction both writes join
 */
const revokeForUndo = (userId: string, session: ClientSession): Promise<Date> =>
    announceWithin(
        session,
        (own) => accountUserService.bumpSessionEpoch(userId, new Date(), own),
        (endedAt) => sessionsRevokedAnnouncement(userId, 'email-change-undo', endedAt)
    );

/**
 * Spend an undo link: epoch, event and restore in ONE transaction, so subscribers cannot read
 * the account before its old address is back. The event is written first: the relay sends one
 * account's rows in order, and a failing `user.profile_changed` consumer must not hold it back.
 *
 * When that does not go through (a refused restore, a link gone since the lookup), epoch and
 * event are written on their own: what a thief holds must stop working all the same.
 *
 * @param token - the token from the mailed link
 * @param userId - the link's holder
 * @returns the saved account, or `undefined` when this request did not win the spend
 * @throws the restore's own error; a failure of the stand-in revoke is only logged beside it
 */
const spendUndoLink = (token: string, userId: string): Promise<UserDocument | undefined> => {
    const revokeAlone = () =>
        withTransaction((session) => revokeForUndo(userId, session)).then(() => nudgeOutbox());

    return spendThen(EMAIL_CHANGE_UNDO_TOKEN_TYPE, token, (session) =>
        revokeForUndo(userId, session).then(() => undoWrite(userId, session))
    ).then(
        (saved) => saved ?? revokeAlone().then(() => undefined),
        (error: unknown) =>
            revokeAlone()
                .catch((revokeError: unknown) => {
                    logger.error({
                        message: 'Email undo failed, and so did ending the sessions.',
                        userId,
                        error: revokeError
                    });
                })
                .then(() => {
                    throw error;
                })
    );
};

/**
 * `POST /account/email-verification/confirm` — spend the verification link and mark the address
 * verified, in one transaction: a failing write leaves the link live for a retry. Of two
 * simultaneous clicks only one wins the spend; the loser gets the same "token not found" an
 * invented token would.
 *
 * @param token - the token from the mailed link
 * @param context - the caller
 * @returns success, or a 422 for a link that is unknown, expired or already used
 */
export const confirmEmailVerification = (
    token: string,
    context: CallerContext
): Promise<ResponseSuccess<undefined> | ResponseReject> =>
    redeemLiveToken(EMAIL_VERIFY_TOKEN_TYPE, token, (user, session) =>
        accountUserService.markEmailVerified(user, session)
    ).then((saved) =>
        saved
            ? auditProvenAddress(
                  saved,
                  context,
                  accountAuditActions.AUTH_EMAIL_VERIFY_COMPLETED
              ).then(() => generateSuccess(undefined, 200))
            : refuseLink(context, 'email_verify', 'account.verify.token-not-found')
    );

/**
 * `POST /account/email-change/confirm` — spend the `email-change` link and swap `pendingEmail` into
 * `email`, in one transaction. A `verify` token never matches this type: the two prove different
 * addresses and must not do each other's work. Once committed, the session rows are cleaned up and
 * the proof audited.
 *
 * @param token - the token from the mailed link
 * @param context - the caller
 * @returns success, or a 422 for a link that is unknown, expired or already used
 * @throws `EmailTakenError` when the new address is taken or reserved by now, or a
 *   duplicate-key error when the unique index catches a race; the link stays live
 */
export const confirmEmailChange = (
    token: string,
    context: CallerContext
): Promise<ResponseSuccess<undefined> | ResponseReject> =>
    findLiveToken(EMAIL_CHANGE_TOKEN_TYPE, token).then((user) => {
        if (!user)
            return refuseLink(context, 'email_change', 'account.email-change.token-not-found');

        const newEmail = swappableEmail(user);
        return spendThen(EMAIL_CHANGE_TOKEN_TYPE, token, (session) =>
            newEmail
                ? accountUserService
                      .applyEmailChange(user, newEmail, session)
                      .then((saved) => ({ saved, swapped: true }))
                : Promise.resolve({ saved: user, swapped: false })
        ).then((result) => {
            if (!result)
                return refuseLink(context, 'email_change', 'account.email-change.token-not-found');
            // Nothing was swapped: no sessions to end, no address proven to audit.
            if (!result.swapped) return generateSuccess(undefined, 200);

            return revokeFor('email-change-confirm', result.saved.id)
                .then(() =>
                    auditProvenAddress(
                        result.saved,
                        context,
                        accountAuditActions.AUTH_EMAIL_CHANGE_COMPLETED
                    )
                )
                .then(() => generateSuccess(undefined, 200));
        });
    });

/**
 * `POST /account/email-change/undo` — spend the undo link mailed to the OLD address and put the
 * account back as it was. Refusals are recorded like every other flow's: the endpoint is public
 * and the token is the credential.
 *
 * Order: find, purge the pending links, {@link spendUndoLink}, then delete the session rows. The
 * links go first: a confirmation link left live would swap back in the address the owner just
 * refused. A failed restore (409) rolls the spend back, so the undo link stays live for a retry.
 *
 * Accepted limit: after a failed restore the account still holds the refused address, so the list
 * of what was revoked (names and public ids, no secret) is mailed there.
 *
 * @param token - the token from the mailed link
 * @param context - the caller
 * @returns success, or a 422 for a link that is unknown, expired or already used
 * @throws a duplicate-key error when another account took the previous address meanwhile
 */
export const undoEmailChangeByToken = (
    token: string,
    context: CallerContext
): Promise<ResponseSuccess<undefined> | ResponseReject> =>
    findLiveToken(EMAIL_CHANGE_UNDO_TOKEN_TYPE, token).then((user) =>
        user
            ? purgePendingLinks(user.id)
                  .then(() => spendUndoLink(token, user.id))
                  // Restored or not, the rows go (and any link asked for meanwhile).
                  .finally(() => revokeFor('email-change-undo', user.id))
                  .then((saved) =>
                      saved
                          ? auditProvenAddress(
                                saved,
                                context,
                                accountAuditActions.AUTH_EMAIL_CHANGE_UNDONE
                            ).then(() => generateSuccess(undefined, 200))
                          : refuseLink(
                                context,
                                'email_change_undo',
                                'account.email-change.token-not-found'
                            )
                  )
            : refuseLink(context, 'email_change_undo', 'account.email-change.token-not-found')
    );
