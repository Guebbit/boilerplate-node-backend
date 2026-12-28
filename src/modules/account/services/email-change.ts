/**
 * @module
 * Requesting and cancelling an email change (`POST` / `DELETE /account/email-change`). Which event applies in which state is
 * `../domain/email-change`; confirming is `./verification`, undoing `./email-change-undo`.
 */

import { emailChangeNoticeEmail, greetableName, recipientLocale } from '../emails';
import { sendAccountMail } from './mail';
import { DAY_MS } from '@domain-primitives/time';
import { emailChangeNext, emailChangeStateOf, undoWindow } from '../domain';
import {
    issueVerificationLink,
    mailVerificationLink,
    resendCooldownRemaining
} from './verification';
import {
    EMAIL_CHANGE_TOKEN_TYPE,
    EMAIL_CHANGE_UNDO_TOKEN_TYPE,
    EMAIL_CHANGE_UNDO_TTL_MS
} from '../token-types';
import {
    generateSuccess,
    generateReject,
    type ResponseSuccess,
    type ResponseReject
} from '@infrastructure/http/response';
import { rejectDatabaseEnvelope } from '@infrastructure/http/errors';
import { type UserDocument } from '@modules/users';
import { accountUserService } from '@modules/users/friends/account';
import { normalizeEmail } from '@infrastructure/persistence/normalize-email';
import type { CallerContext } from '@types';
import { recordAudit } from '@infrastructure/observability/audit';
import { accountAuditActions } from '../audit';
import { issueToken, removeTokens } from './tokens';
import { auditRefusedWrite, loadCurrentAccount, withOwnAccount } from './caller';
import { withTransaction } from '@infrastructure/runtime/database';
import type { ClientSession } from 'mongoose';
import { mailRecipientRefusal } from '../mail-budget';
import { resendTooSoon } from '../cooldown';
import { ERROR_CODES, type ErrorCode } from '@api/error-codes';
import { getCurrentLocale, longUtcDateTime, t } from '@infrastructure/i18n';

/**
 * `POST /account/email-change` — parks the requested address as `pendingEmail`, never as `email`.
 * The account keeps its current, PROVEN address until the new one is confirmed through
 * `POST /account/email-change/confirm`.
 *
 * Outcomes, in the order they are judged:
 * - CURRENT address: 409 `EMAIL_ALREADY_CURRENT`, nothing changes.
 * - FROZEN, the last change's undo link still live: 409 `EMAIL_CHANGE_FROZEN`.
 * - PENDING address: 409 `EMAIL_CHANGE_ALREADY_PENDING`, nothing mailed (`/resend` mails again).
 * - Held by ANOTHER account (its `email`, `pendingEmail` or reserved address): 409
 *   `EMAIL_ALREADY_USED` — the REQUEST-TIME half of the collision rule. The unique indexes and
 *   `refuseTakenEmail` are the swap-time half. The two are up to 24 hours apart for a confirmed
 *   account, up to seven days past the planned erasure for one never confirmed.
 * - Inside the minute after the last request: 429 `EMAIL_CHANGE_TOO_SOON`. A genuine change mails
 *   two addresses, so it is paced like the resend button. Answered before the mailbox budget is
 *   touched, so a paced request spends nothing.
 * - The new mailbox's budget spent: refused BEFORE the save, so `pendingEmail` stays as it was.
 * - Otherwise: saved, then both mails sent. A different address replaces a pending one, and the
 *   newest link is the only live one.
 *
 * @see docs/modules/account.md#proving-an-address
 * @param userId - the authenticated caller
 * @param requestedEmail - the validated address
 * @param context - the caller
 */
export const requestEmailChange = (
    userId: string,
    requestedEmail: string,
    context: CallerContext
): Promise<ResponseSuccess<UserDocument> | ResponseReject> =>
    withOwnAccount(userId, (user) => {
        const wanted = normalizeEmail(requestedEmail);
        if (wanted === normalizeEmail(user.email))
            return alreadyHeld(
                ERROR_CODES.EMAIL_ALREADY_CURRENT,
                'account.email-change.already-current'
            );
        const frozen = frozenRefusal(user);
        if (frozen) return frozen;
        if (
            emailChangeStateOf(user, new Date()) === 'pending' &&
            wanted === normalizeEmail(user.pendingEmail ?? '')
        )
            return alreadyHeld(
                ERROR_CODES.EMAIL_CHANGE_ALREADY_PENDING,
                'account.email-change.already-pending'
            );

        return accountUserService
            .emailOrPendingEmailTaken(requestedEmail, user.id)
            .then((taken) =>
                taken
                    ? alreadyHeld(
                          ERROR_CODES.EMAIL_ALREADY_USED,
                          'account.email-change.already-used'
                      )
                    : saveRequestedEmail(user, requestedEmail, context)
            );
    })
        .catch((error: unknown) => rejectDatabaseEnvelope('auth', error))
        .then((result) => (result.success ? generateSuccess(result.data, 200) : result));

/**
 * A 409 for an address the request cannot take: the account's own, the one already pending, or one
 * another account holds.
 */
const alreadyHeld = (code: ErrorCode, messageKey: string): ResponseReject =>
    generateReject(409, [{ code, message: t(messageKey) }]);

/**
 * The 409 for an account that may not ask for a change yet: its address moved and the undo link is
 * still live. Says until when.
 *
 * @param user - the account, loaded with credentials
 * @returns the refusal, or `undefined` when a request applies
 */
const frozenRefusal = (user: UserDocument): ResponseReject | undefined => {
    const state = emailChangeStateOf(user, new Date());
    if (emailChangeNext(state, 'request') !== undefined || !user.emailUndoUntil) return undefined;

    return generateReject(409, [
        {
            code: ERROR_CODES.EMAIL_CHANGE_FROZEN,
            message: t('account.email-change.frozen', {
                date: longUtcDateTime(getCurrentLocale(), user.emailUndoUntil)
            })
        }
    ]);
};

/**
 * The pacing, the mailbox budget, the write and the two mails of a genuine request — everything
 * after {@link requestEmailChange} has decided the address is free to ask for.
 */
const saveRequestedEmail = (
    user: UserDocument,
    requestedEmail: string,
    context: CallerContext
): Promise<ResponseSuccess<UserDocument> | ResponseReject> =>
    resendCooldownRemaining(user, EMAIL_CHANGE_TOKEN_TYPE).then((wait) => {
        if (wait > 0)
            return resendTooSoon(
                ERROR_CODES.EMAIL_CHANGE_TOO_SOON,
                t('account.email-change.too-soon'),
                wait
            );

        return mailRecipientRefusal(requestedEmail, context).then(
            (refusal) =>
                refusal ??
                storeRequestedEmail(user.id, requestedEmail, context.sessionEpoch)
                    .catch((error: unknown) =>
                        auditRefusedWrite(
                            error,
                            context,
                            accountAuditActions.AUTH_EMAIL_CHANGE_REQUESTED
                        )
                    )
                    .then((requested) =>
                        notifyEmailChangeRequested(requested, context).then(() =>
                            generateSuccess(requested.saved, 200)
                        )
                    )
        );
    });

/**
 * `DELETE /account/email-change` — the explicit cancel. Resending the current address through
 * {@link applyEmailChangeRequest} never performs one as a side effect. A no-op when nothing is
 * pending, so a client can call it without checking `GET /account` first — but when something WAS
 * pending, the live `email-change` link is revoked in the same call, so it cannot still swap in
 * the address this cancel just gave up on.
 */
export const cancelPendingEmailChange = (
    userId: string,
    context: CallerContext
): Promise<ResponseSuccess<UserDocument> | ResponseReject> =>
    accountUserService
        .findByIdWithPendingEmail(userId)
        .then<ResponseSuccess<UserDocument> | ResponseReject>((user) => {
            if (!user) return generateReject(401, []);
            /**
             * Only `pendingEmail` is loaded here: enough to tell whether `cancel` applies, which
             * is all the table is asked for.
             */
            const state = emailChangeStateOf(user, new Date());
            const hadPending = emailChangeNext(state, 'cancel') !== undefined;
            return accountUserService
                .cancelPendingEmail(user)
                .then((saved) => revokeCanceledChange(hadPending, saved, context))
                .then((saved) => generateSuccess(saved, 200));
        })
        .catch((error: unknown) => rejectDatabaseEnvelope('auth', error));

/**
 * Revoke the now-pointless `email-change` token and audit the cancel — only when a change was
 * actually pending, so a no-op cancel doesn't claim (or log) one that never happened.
 */
const revokeCanceledChange = (
    hadPending: boolean,
    user: UserDocument,
    context: CallerContext
): Promise<UserDocument> => {
    if (!hadPending) return Promise.resolve(user);
    return removeTokens(user.id, [EMAIL_CHANGE_TOKEN_TYPE]).then(() => {
        recordAudit(context, {
            action: accountAuditActions.AUTH_EMAIL_CHANGE_CANCELED,
            outcome: 'success'
        });
        return user;
    });
};

/** A stored request: the account as saved, and the links its mails carry. */
interface RequestedEmail {
    saved: UserDocument;
    /** Absent for an address nobody proved: it gets no undo link. */
    undoToken: string | undefined;
    confirmToken: string;
}

/**
 * The undo link of a request from a proven address, and the two dates that reserve the address
 * while it lives. An unproved address gets neither. The link is issued first, so the date is never
 * earlier than the link's own end. The dates are assigned, not saved.
 *
 * @param user - the account as read in the request's transaction
 * @param session - that transaction
 * @returns the link's plaintext, or `undefined` for an unproved address
 */
const openUndoLink = (user: UserDocument, session: ClientSession): Promise<string | undefined> => {
    if (!user.verifiedAt) return Promise.resolve(undefined);

    // Read now, before the link: the run's first moment is this transaction's start, not its end.
    const { emailChangeRequestedAt } = undoWindow(user, new Date(), EMAIL_CHANGE_UNDO_TTL_MS);
    return issueToken(user.id, EMAIL_CHANGE_UNDO_TOKEN_TYPE, EMAIL_CHANGE_UNDO_TTL_MS, {
        session
    }).then((undoToken) => {
        const { emailUndoUntil } = undoWindow(user, new Date(), EMAIL_CHANGE_UNDO_TTL_MS);
        user.emailUndoUntil = emailUndoUntil;
        user.emailChangeRequestedAt = emailChangeRequestedAt;
        return undoToken;
    });
};

/**
 * Park the address and issue the links in ONE transaction, read first under the request's epoch:
 * a change that ends the sessions in between, a confirm included, leaves neither the address nor a
 * live link.
 * Only the newest request's undo link lives: issuing replaces an older one, since it would restore
 * an address this change no longer leaves behind.
 *
 * @param userId - the caller
 * @param requestedEmail - the validated address
 * @param sessionEpoch - the request's
 */
const storeRequestedEmail = (
    userId: string,
    requestedEmail: string,
    sessionEpoch: number | undefined
): Promise<RequestedEmail> =>
    withTransaction(async (session) => {
        const current = await loadCurrentAccount(userId, sessionEpoch, session);
        // Not frozen, so nothing reserves it any more, and a later undo would restore it.
        current.previousEmail = undefined;
        const undoToken = await openUndoLink(current, session);
        const saved = await accountUserService.setPendingEmail(current, requestedEmail, session);
        // An unconfirmed account gets a day to confirm the new address before its lock.
        const unverifiedDueAt = await accountUserService.postponeUnverified(
            userId,
            new Date(Date.now() + DAY_MS),
            session
        );
        // The mail tells this date; the write above already stored it.
        saved.unverifiedDueAt = unverifiedDueAt;
        saved.unmarkModified('unverifiedDueAt');
        const confirmToken = await issueVerificationLink(userId, EMAIL_CHANGE_TOKEN_TYPE, {
            session,
            endsAt: saved.emailUndoUntil,
            // As stored: the typed address may differ by case, and the click compares.
            address: saved.pendingEmail,
            unverifiedDueAt
        });
        return { saved, undoToken, confirmToken };
    });

/**
 * Sends the two mails a genuine change owes, after the commit: a notice to the OLD address, with a
 * 7-day undo link when that address was proven (see {@link emailChangeNoticeEmail}), and the
 * verification link to the new one.
 * Then records that it was requested: what is worth auditing is that a confirmation is now in
 * someone's inbox, not that a field was set. AWAITED, unlike most account mail, so the response
 * does not race the mails.
 *
 * @param requested - the committed request
 * @param context - the caller
 */
const notifyEmailChangeRequested = (
    { saved, undoToken, confirmToken }: RequestedEmail,
    context: CallerContext
): Promise<void> =>
    sendAccountMail(
        saved.email,
        emailChangeNoticeEmail(
            recipientLocale(saved.locale, context),
            greetableName(saved, saved.email),
            saved.pendingEmail ?? '',
            undoToken
        )
    )
        .then(() => mailVerificationLink(saved, context, EMAIL_CHANGE_TOKEN_TYPE, confirmToken))
        .then(() => {
            recordAudit(context, {
                action: accountAuditActions.AUTH_EMAIL_CHANGE_REQUESTED,
                outcome: 'success'
            });
        });
