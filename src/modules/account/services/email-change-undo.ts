/**
 * @module
 * The "this wasn't me" link of an email change, mailed to the address the account had. Whoever
 * changed the address may know the password or have added a way in of their own, so the undo takes
 * those away too and mails a link to choose a new password.
 *
 * @see docs/modules/account-proof-and-export.md#undo-reclaims
 */

import type { ClientSession } from 'mongoose';
import { isRestorable, type UserDocument } from '@modules/users';
import { accountUserService } from '@modules/users/friends/account';
import { accessService } from '@modules/access';
import { findLiveToken, spendThen, refuseLink, removeTokens } from './tokens';
import { withTransaction } from '@infrastructure/runtime/database';
import { logger } from '@infrastructure/adapters/logger';
import { announceWithin, nudgeOutbox } from '@kernel/outbox';
import {
    revokeFor,
    purgePendingLinks,
    settleEmailUndo,
    sessionsRevokedAnnouncement,
    PENDING_TOKEN_TYPES
} from './revocation';
import { issueResetToken } from './password-reset-request';
import { sendAccountMail } from './mail';
import { emailChangeUndoneEmail, greetableName, recipientLocale } from '../emails';
import { authenticatorAddedSince } from '../domain';
import { EMAIL_CHANGE_UNDO_TOKEN_TYPE } from '../token-types';
import { generateSuccess } from '@infrastructure/http/response';
import type { ResponseSuccess, ResponseReject } from '@infrastructure/http/response';
import type { CallerContext } from '@types';
import { accountAuditActions } from '../audit';
import type { AuditAction } from '@infrastructure/observability/audit';
import { auditProvenAddress } from './verification';
import { recordAccountAudit } from './caller';

/** What an undo's transaction took away, for the audit rows and the mail written after it. */
interface Undone {
    saved: UserDocument;
    providers: string[];
    hadPassword: boolean;
    appRemoved: boolean;
    resetToken: string;
}

/**
 * Start the count of wrong codes again, on the document only: the caller's own write saves it.
 *
 * @param user - the account
 */
const clearWrongCodes = (user: UserDocument): void => {
    user.mfaFailures = 0;
    user.mfaTotalFailures = 0;
    user.mfaLockedUntil = undefined;
};

/**
 * Take away the authenticator app armed since the change was asked for, with its backup codes, and
 * start the count of wrong codes again: the caller does so only for an account with no app armed.
 * A staff account keeps its app and its count: an undo must not remove a staff member's protection,
 * a technician does that by hand.
 *
 * Runs after the account's own save, which would otherwise write the factor array whole.
 *
 * @param user - the account as just saved, inside the transaction
 * @param requestedAt - when the change was first asked for
 * @param session - the undo's transaction
 * @returns whether an app was removed
 */
const removeAppAddedSince = (
    user: UserDocument,
    requestedAt: Date | undefined,
    session: ClientSession
): Promise<boolean> => {
    if (!authenticatorAddedSince(requestedAt, user.authenticatorEnabledAt))
        return Promise.resolve(false);

    return accessService.holdsStaffRole(user.id).then((staff) => {
        if (staff) return false;

        // Present: `authenticatorEnabledAt` is derived from this entry, in the same write.
        user.twoFactorMethods.splice(
            user.twoFactorMethods.findIndex((entry) => entry.method === 'totp'),
            1
        );
        user.pendingAuthenticator = undefined;
        user.twoFactorBackupCodes = [];
        user.twoFactorBackupCodeSalt = undefined;
        // Wrong codes against the removed app must not lock out the next one.
        clearWrongCodes(user);

        return accountUserService
            .writeTwoFactorOutcome(
                user,
                { dropped: ['totp'], discardCodesIfDisarmed: true },
                session
            )
            .then(() => true);
    });
};

/**
 * The write of an undo link: put the account back as it was before the change, and close its undo
 * window. A pending change is canceled, a confirmed one restored; with nothing left to undo, the
 * rest still happens. The password and every provider link go, an app armed since the change too,
 * and the old one-time links are replaced by one reset link.
 *
 * Reads the account INSIDE the transaction: whether the change was confirmed is decided from what
 * is stored now, not from a copy taken before the spend. A confirmation that lands between the
 * link's lookup and the spend must be restored, not skipped.
 *
 * @param userId - the link's holder
 * @param session - the transaction that also deletes the link
 * @returns what was done, or `undefined` when the account no longer exists
 * @throws a duplicate-key error when another account took the previous address since
 */
const undoWrite = (userId: string, session: ClientSession): Promise<Undone | undefined> =>
    accountUserService.findByIdWithCredentials(userId, session).then((fresh) => {
        if (!fresh) return undefined;

        // Read before the writes below take them away.
        const requestedAt = fresh.emailChangeRequestedAt;
        const providers = fresh.oauthAccounts.map(({ provider }) => provider);
        const hadPassword = fresh.password !== undefined;

        // Removed, not replaced by a random one: with none, a mailed code confirms the person.
        fresh.password = undefined;
        // Every provider link, whenever made. A whole-array write, meant: read and written in one
        // transaction, so a link landing in between is a write conflict and this runs again.
        fresh.oauthAccounts = [];
        fresh.emailUndoUntil = undefined;
        fresh.emailChangeRequestedAt = undefined;

        // With no app left on, wrong codes a thief ran up must not lock the owner out of emailed ones.
        if (!fresh.authenticatorEnabledAt) clearWrongCodes(fresh);

        // Not by the date: the link was just found live, and a clock read later must not say otherwise.
        const restored = fresh.previousEmail
            ? accountUserService.restorePreviousEmail(fresh, session)
            : accountUserService.cancelPendingEmail(fresh, session);

        return restored.then((saved) =>
            removeAppAddedSince(saved, requestedAt, session).then((appRemoved) =>
                // Old links first, then the new one; a resend held meanwhile loses its link too.
                removeTokens(userId, PENDING_TOKEN_TYPES, session)
                    .then(() => issueResetToken(saved, session))
                    .then((resetToken) => ({
                        saved,
                        providers,
                        hadPassword,
                        appRemoved,
                        resetToken
                    }))
            )
        );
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
 * @returns what was done, or `undefined` when this request did not win the spend
 * @throws the restore's own error; a failure of the stand-in revoke is only logged beside it
 */
const spendUndoLink = (token: string, userId: string): Promise<Undone | undefined> => {
    const revokeAlone = () =>
        withTransaction((session) => revokeForUndo(userId, session)).then(() => nudgeOutbox());

    return spendThen(EMAIL_CHANGE_UNDO_TOKEN_TYPE, token, (session) =>
        revokeForUndo(userId, session).then(() => undoWrite(userId, session))
    ).then(
        (undone) => undone ?? revokeAlone().then(() => undefined),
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
 * Mail the restored address the one mail an undo sends: the link to choose a password, and what was
 * taken away. The sign-in method and two-factor notices are not sent beside it.
 *
 * @param undone - what the transaction did
 * @param context - the caller, whose locale is the fallback for the mail
 */
const mailUndone = (undone: Undone, context: CallerContext): Promise<void> => {
    const { saved, providers, hadPassword, appRemoved, resetToken } = undone;
    const armed = (method: string): boolean =>
        saved.twoFactorMethods.some((entry) => entry.method === method && entry.enrolledAt);

    return sendAccountMail(
        saved.email,
        emailChangeUndoneEmail(
            recipientLocale(saved.locale, context),
            greetableName(saved, saved.email),
            resetToken,
            {
                passwordCancelled: hadPassword,
                providers,
                appRemoved,
                appKept: armed('totp'),
                emailedCodesKept: armed('email'),
                purgeAt: isRestorable(saved) ? saved.purgeAt : undefined
            }
        ),
        // Urgent: the only way the person is told how to get back in.
        { urgent: true }
    );
};

/**
 * The audit rows of a committed undo. Each reads the person's role; a failed read costs that row,
 * logged, and never the undo, which is already done.
 *
 * @param undone - what the transaction did
 * @param context - the caller
 */
const auditUndo = (undone: Undone, context: CallerContext): Promise<void> => {
    const { saved, providers, appRemoved } = undone;
    const reason = 'email-change-undo';
    const record = (action: AuditAction, metadata: Record<string, string>): Promise<void> =>
        recordAccountAudit(context, saved.id, { action, outcome: 'success', metadata });

    return Promise.allSettled([
        auditProvenAddress(saved, context, accountAuditActions.AUTH_EMAIL_CHANGE_UNDONE),
        ...providers.map((via) => record(accountAuditActions.AUTH_OAUTH_UNLINKED, { via, reason })),
        ...(appRemoved
            ? [record(accountAuditActions.AUTH_2FA_DISABLED, { method: 'totp', reason })]
            : [])
    ]).then((rows) => {
        for (const row of rows)
            if (row.status === 'rejected')
                logger.warn({
                    message: 'Could not audit an undone email change.',
                    userId: saved.id,
                    error: row.reason as unknown
                });
    });
};

/**
 * What a committed undo still owes, outside its transaction. The mail goes first: the link is spent,
 * so the mail is the owner's only way in, and nothing that can fail runs before it. Then the session
 * rows and pending links, then the audit rows.
 *
 * This flow's own clean-up spares the reset link just mailed. The clean-up of a confirmation or a
 * password change that committed a moment before does not: the link can arrive dead, and "Forgot
 * password" sends another at once.
 *
 * @param undone - what the transaction did
 * @param context - the caller
 */
const finishUndo = (undone: Undone, context: CallerContext): Promise<void> =>
    mailUndone(undone, context)
        .then(() => settleEmailUndo(undone.saved.id))
        .then(() => auditUndo(undone, context));

/**
 * `POST /account/email-change/undo` — spend the undo link mailed to the OLD address and put the
 * account back as it was. Refusals are recorded like every other flow's: the endpoint is public
 * and the token is the credential.
 *
 * Order: find, purge the pending links, {@link spendUndoLink}, then {@link finishUndo}. The links go
 * first: a confirmation link left live would swap back in the address the owner just refused. A
 * failed restore (409) rolls the spend back, so the undo link stays live for a retry.
 *
 * A reset link survives both purges, unless the undo FAILED: it is the one the undo mails.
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
                  .then(
                      (undone) =>
                          undone
                              ? finishUndo(undone, context).then(() =>
                                    generateSuccess(undefined, 200)
                                )
                              : // Already spent: the rows go, and any link asked for meanwhile.
                                settleEmailUndo(user.id).then(() =>
                                    refuseLink(
                                        context,
                                        'email_change_undo',
                                        'account.email-change-undo.token-not-found'
                                    )
                                ),
                      (error: unknown) =>
                          revokeFor('email-change-undo', user.id).then(() => {
                              throw error;
                          })
                  )
            : refuseLink(context, 'email_change_undo', 'account.email-change-undo.token-not-found')
    );
