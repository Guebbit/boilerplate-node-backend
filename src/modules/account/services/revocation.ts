/**
 * @module
 * Ending sessions, in one place: {@link revokeFor} acts on a cause from the `REVOCATION` table
 * (`../domain/revocation.ts`), which says what each cause moves, purges and announces.
 *
 * The epoch is the part that matters (it kills live ACCESS tokens too). A cause either rides it in
 * the flow's own write, or {@link revokeFor} moves it in its own transaction. The row and
 * link deletion that follows is housekeeping.
 *
 * @see docs/modules/account-sessions.md#revocation
 */

import { accountUserService } from '@modules/users/friends/account';
import { logger } from '@infrastructure/adapters/logger';
import { announceInTransaction, type OutboxAnnouncement } from '@kernel/outbox';
import { ACCOUNT_SESSIONS_REVOKED } from '../events';
import {
    REVOCATION,
    announces,
    type RevocationCause,
    type SessionsRevokedReason
} from '../domain/revocation';
import { sessionRepository } from '../repository';
import { removeTokens } from './tokens';
import {
    PASSWORD_RESET_TOKEN_TYPE,
    EMAIL_VERIFY_TOKEN_TYPE,
    EMAIL_CHANGE_TOKEN_TYPE,
    MFA_CHALLENGE_TOKEN_TYPE,
    DELETION_RESTORE_TOKEN_TYPE,
    type VerificationTokenType
} from '../token-types';

/**
 * The outbox row that tells subscribers (`api-keys`, `personal-tokens`) an account's sessions were
 * ended wholesale.
 *
 * @param userId - the account
 * @param reason - why its sessions ended
 * @param endedAt - the epoch the move stored, as the bump returned it: a subscriber revokes what was
 *   made under an earlier one, so a redelivery never reaches a credential a new login made after
 */
export const sessionsRevokedAnnouncement = (
    userId: string,
    reason: SessionsRevokedReason,
    endedAt: Date
): OutboxAnnouncement<typeof ACCOUNT_SESSIONS_REVOKED> => ({
    name: ACCOUNT_SESSIONS_REVOKED,
    payload: { userId, reason, endedAt: endedAt.toISOString() },
    aggregateId: userId
});

/**
 * The one-time token kinds a cause with `pending` kills, listed by name rather than "everything":
 * a kind added later must opt IN to being purged, and the email-change undo token deliberately
 * never does (its own flow purges these first and spends the link right after, in the restore's
 * transaction; purging it here would kill the link before its action ran).
 *
 * @internal Only the undo deletes them inside its own transaction.
 */
export const PENDING_TOKEN_TYPES: readonly VerificationTokenType[] = [
    PASSWORD_RESET_TOKEN_TYPE,
    EMAIL_VERIFY_TOKEN_TYPE,
    EMAIL_CHANGE_TOKEN_TYPE,
    MFA_CHALLENGE_TOKEN_TYPE,
    DELETION_RESTORE_TOKEN_TYPE
];

/**
 * What an email undo may delete outside its transaction: never a reset link, which is the one it
 * has just mailed, or the one a double click's first request mailed.
 */
const UNDO_PURGED_TOKEN_TYPES = PENDING_TOKEN_TYPES.filter(
    (type) => type !== PASSWORD_RESET_TOKEN_TYPE
);

/**
 * Move the epoch, for a cause that owns it. An announcing cause writes the
 * `account.sessions_revoked` row in the SAME transaction, so subscribers hear of it exactly when
 * the sessions died, and a failing subscriber is retried by the relay rather than skipped.
 *
 * @param cause - why sessions end
 * @param userId - the account
 */
const moveEpoch = (cause: RevocationCause, userId: string): Promise<void> => {
    if (REVOCATION[cause].epoch === 'with-write') return Promise.resolve();
    if (!announces(cause)) return accountUserService.bumpSessionEpoch(userId).then(() => undefined);

    return announceInTransaction(
        // The announced `endedAt` is the value the bump RETURNS, the epoch really stored. Hands
        // back both: a `write` that resolves to nothing announces nothing.
        (session) =>
            accountUserService
                .bumpSessionEpoch(userId, new Date(), session)
                .then((endedAt) => ({ userId, endedAt })),
        ({ userId: id, endedAt }) => sessionsRevokedAnnouncement(id, cause, endedAt)
    ).then(() => undefined);
};

/**
 * Delete the session rows, and the pending links when the cause purges them. Housekeeping once the
 * epoch has moved: it already refuses every old token, so a failure here is logged and not turned
 * into an error for a change that has landed.
 *
 * @param cause - why sessions end
 * @param userId - the account
 * @param pendingTypes - the links a cause with `pending` deletes
 */
const settle = (
    cause: RevocationCause,
    userId: string,
    pendingTypes: readonly VerificationTokenType[] = PENDING_TOKEN_TYPES
): Promise<void> =>
    Promise.all([
        sessionRepository.removeAll(userId),
        REVOCATION[cause].pending ? removeTokens(userId, pendingTypes) : undefined
    ])
        .then(() => undefined)
        .catch((error: unknown) => {
            logger.warn({
                message: 'Sessions ended, but deleting their rows or links failed.',
                userId,
                cause,
                error
            });
        });

/**
 * Delete the pending one-time links AHEAD of a write that a live one could undo: a confirmation
 * link would swap back in the address an email undo is restoring. Best effort, like the clean-up
 * after the epoch: a failure is logged, and the flow goes on to end the sessions. A reset link
 * stays: see {@link settleEmailUndo}.
 *
 * @param userId - the account
 */
export const purgePendingLinks = (userId: string): Promise<void> =>
    removeTokens(userId, UNDO_PURGED_TOKEN_TYPES).catch((error: unknown) => {
        logger.warn({
            message: 'Deleting the pending links ahead of an email undo failed.',
            userId,
            error
        });
    });

/**
 * End the account's sessions for a cause: move the epoch if the cause owns it, then delete the
 * rows and any pending links. A cause that rides the epoch in its own write (`with-write`) calls
 * this AFTER that write, for the rest.
 *
 * @param cause - why sessions end
 * @param userId - the account
 */
export const revokeFor = (cause: RevocationCause, userId: string): Promise<void> =>
    moveEpoch(cause, userId).then(() => settle(cause, userId));

/**
 * The rows and links left after an email undo that did not fail: its transaction has moved the
 * epoch. Every pending link goes but a reset link, which the undo mails to the restored address.
 * A FAILED undo calls {@link revokeFor} instead, which deletes that kind too.
 *
 * @param userId - the account
 */
export const settleEmailUndo = (userId: string): Promise<void> =>
    settle('email-change-undo', userId, UNDO_PURGED_TOKEN_TYPES);
