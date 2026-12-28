/**
 * @module
 * The `account` end of the shared kernel, write side: one narrow mutation per operation.
 */

import { Error as MongooseError, type ClientSession, type Types } from 'mongoose';
import { announceWithin } from '@kernel/outbox';
import { DELIVERED_CODE_FIELDS } from '../model';
import { USER_PROFILE_CHANGED } from '../events';
import type { DeliveredCodeSlot, DeliveredCodeState, MfaReservation, UserDocument } from '../model';
import { userRepository, type MfaLockPolicy } from '../repository';
import { refuseTakenEmail } from './lookups';
import {
    isEmptyWrite,
    markEntryWritten,
    planTwoFactorWrite,
    settleTwoFactorWrite,
    type AuthenticatorSwap,
    type TwoFactorWriteOptions,
    type TwoFactorWriteOutcome
} from '../two-factor-write';

/**
 * Forget the delivered code on a loaded entry — the copy of what a spend just did in the
 * database, or the reset before a method is re-armed.
 */
export const clearDeliveredCode = (entry: DeliveredCodeState): void => {
    for (const field of DELIVERED_CODE_FIELDS) entry[field] = undefined;
};

/** The paths a password write may touch without it being an edit of the profile. */
const NOT_AN_EDIT_PATHS: ReadonlySet<string> = new Set([
    'password',
    'mfaFailures',
    'mfaLockedUntil'
]);

/**
 * Set an account's password — `account/services/password.ts`'s `passwordWrite` is the only
 * caller, the write both a password reset and an authenticated password change go through.
 * Takes the already-loaded, already-validated account: each door refuses a weak or breached
 * password with its own breach check well before this point, so nothing here re-checks either.
 *
 * @param user - the account, carrying its credential fields
 * @param password - the new password, already accepted
 * @param session - the transaction this write belongs to, when the caller owns one
 */
export const setPassword = (
    user: UserDocument,
    password: string,
    session?: ClientSession
): Promise<UserDocument> => {
    user.password = password;
    /**
     * A reset also re-stamps `verifiedAt`, which is on the wire: that is an edit. A plain change
     * (password and the 2FA lock only, all off the wire) is not, so it must not 412 an open form.
     */
    const isEdit = user.modifiedPaths().some((path) => !NOT_AN_EDIT_PATHS.has(path));
    return isEdit
        ? userRepository.save(user, session)
        : userRepository.saveWithoutEdit(user, session);
};

/**
 * The address was proven: open the lock `reap:unverified-accounts` made and drop its dates. A lock
 * by staff, the owner or the quiet-accounts job stays. It writes the database, not the loaded copy:
 * that copy can be older than the lock, and saving it would leave a confirmed account locked.
 *
 * @param user - the account as just saved; the four fields are cleared on it too
 * @param session - the transaction that saved the proof
 * @returns `user`, unmarked, so no later save writes those fields again
 * @internal Opens a locked account; only a proof of the address may call it.
 */
export const endUnverifiedClock = (
    user: UserDocument,
    session: ClientSession
): Promise<UserDocument> =>
    userRepository.endUnverifiedClock(user.id, session).then(() => {
        if (user.deletedBy === 'unverified') {
            user.deletedAt = undefined;
            user.deletedBy = undefined;
            user.unmarkModified('deletedAt');
            user.unmarkModified('deletedBy');
        }
        user.unverifiedDueAt = undefined;
        user.unverifiedRemindersDue = undefined;
        user.unmarkModified('unverifiedDueAt');
        user.unmarkModified('unverifiedRemindersDue');
        return user;
    });

/**
 * Prove an account's email: stamp `verifiedAt` and save — document-only, per this file's own
 * module docblock. No role moves: `verifiedAt` is what turns the computed `unverified` audience
 * into `customer` (`markVerified` in `account/services/verification.ts` is the password-reset
 * path). Takes the already-loaded holder of the link, not an id: the caller found
 * it already, and a second fetch here would just be a redundant round trip.
 *
 * @param user - the holder of the link being spent
 * @param session - the transaction that also deletes the link
 */
export const markEmailVerified = (
    user: UserDocument,
    session: ClientSession
): Promise<UserDocument> => {
    user.verifiedAt = new Date();
    return userRepository.save(user, session).then((saved) => endUnverifiedClock(saved, session));
};

/**
 * Save an address that really moved, with the `user.profile_changed` outbox row in the caller's
 * transaction: the webhook exists exactly when the new address does (GDPR Art. 19). The caller
 * wakes the relay after the commit. Mongoose does not nest transactions, hence `announceWithin`.
 *
 * @param user - the account, with `email` already assigned
 * @param session - the caller's open transaction
 */
const saveAnnouncingEmail = (user: UserDocument, session: ClientSession): Promise<UserDocument> =>
    announceWithin(
        session,
        (own) => userRepository.save(user, own),
        (saved) => ({
            name: USER_PROFILE_CHANGED,
            payload: { userId: saved.id, changed: ['email'] },
            aggregateId: saved.id
        })
    );

/**
 * Swap a proven `pendingEmail` into `email`, and mark the account verified — the new address just
 * proved itself. Sets `verifiedAt` and moves no role: the `unverified` audience is computed, and an
 * email change can be the first proof such a signup ever completes. The sessions end in this same transaction (`bumpSessionEpoch`); purging the links and
 * session rows that follow is the caller's job, not this operation's.
 *
 * @param user - the holder of the link being spent
 * @param newEmail - the proven address
 * @param session - the transaction that also deletes the link
 */
export const applyEmailChange = (
    user: UserDocument,
    newEmail: string,
    session: ClientSession
): Promise<UserDocument> =>
    // The request-time check is too old: another account may have reserved the address since.
    refuseTakenEmail(newEmail, session).then(() => {
        /**
         * The only copy of the address being left, kept for the undo link and only while one is
         * live: an unproved address gets none. Guarded: the driver may run the transaction again,
         * and by then `email` is already the new one.
         */
        if (user.email !== newEmail)
            user.previousEmail =
                user.emailUndoUntil && user.emailUndoUntil > new Date() ? user.email : undefined;
        user.email = newEmail;
        user.pendingEmail = undefined;
        user.verifiedAt = new Date();
        // The address is the recovery channel: whoever held the account under the old one is out now.
        return userRepository.bumpSessionEpoch(user.id, new Date(), session).then((epoch) => {
            if (!epoch) throw new MongooseError.DocumentNotFoundError(user.id);
            return saveAnnouncingEmail(user, session).then((saved) =>
                endUnverifiedClock(saved, session)
            );
        });
    });

/**
 * Put back the address held before the last confirmed change — the undo link's action. The old
 * address was proven when it was first verified, so `verifiedAt` stays. Document-only, like
 * {@link applyEmailChange}: ending the sessions is the caller's job. Rejects with a duplicate-key
 * error when another account has taken the old address since, which the caller answers as 409.
 *
 * @param user - the account, loaded with `previousEmail`
 * @param session - the transaction that also deletes the undo link
 */
export const restorePreviousEmail = (
    user: UserDocument,
    session: ClientSession
): Promise<UserDocument> => {
    if (user.previousEmail) user.email = user.previousEmail;
    user.previousEmail = undefined;
    user.pendingEmail = undefined;
    return saveAnnouncingEmail(user, session);
};

/**
 * Discard a pending email change without proving the new address — its own explicit action
 * (`DELETE /account/email-change`), distinct from {@link applyEmailChange}'s swap-on-proof. A
 * no-op when nothing is pending, so the caller does not need to check first.
 *
 * @param user - the account
 * @param session - the transaction that also deletes the undo link; absent for the owner's own cancel
 */
export const cancelPendingEmail = (
    user: UserDocument,
    session?: ClientSession
): Promise<UserDocument> => {
    user.pendingEmail = undefined;
    return userRepository.save(user, session);
};

/**
 * Park a requested address as `pendingEmail`, replacing any earlier one. `email` itself is never
 * touched: it changes only when {@link applyEmailChange} swaps a proven address in. No collision or
 * pacing check here; `account` asked both before calling.
 */
export const setPendingEmail = (
    user: UserDocument,
    email: string,
    session?: ClientSession
): Promise<UserDocument> => {
    user.pendingEmail = email;
    return userRepository.save(user, session);
};

/**
 * Stamp that an inactive account has been warned, so the reaper (`reap:inactive-accounts`)
 * does not warn it twice. The one field this operation may touch.
 */
export const markInactivityWarned = (user: UserDocument): Promise<void> =>
    userRepository.markInactivityWarned(user.id, new Date());

/**
 * Take a write's outcome back onto the loaded copy and leave those paths unmodified, so the
 * copy reads what is stored and does not resend it.
 *
 * @param user - the copy the write was planned from
 * @param outcome - what the database says it now holds
 * @param options - the write's backup-code instructions, which decide what the copy mirrors
 */
export const adoptTwoFactorOutcome = (
    user: UserDocument,
    outcome: TwoFactorWriteOutcome,
    options: TwoFactorWriteOptions
): void => {
    user.twoFactorEnabledAt = outcome.enabledAt;
    if (options.discardCodesIfDisarmed && !outcome.enabledAt) {
        user.twoFactorBackupCodes = [];
        user.twoFactorBackupCodeSalt = undefined;
    }
    if (options.mintCodes && outcome.backupCodeSalt === options.mintCodes.salt) {
        user.twoFactorBackupCodes = options.mintCodes.digests;
        user.twoFactorBackupCodeSalt = options.mintCodes.salt;
    }
    settleTwoFactorWrite(user);
};

/**
 * {@link persistTwoFactorMethods} with the backup-code instructions and the outcome. An empty
 * write sends nothing and answers from the copy.
 *
 * No check here: `account` has already proved the second factor (`friends/account.ts`).
 *
 * @param user - the loaded copy, credentials included, as the request left it
 * @param options - methods removed, and whether to discard or mint backup codes inside the write
 * @returns what is stored after the write; a caller that asked to mint compares `backupCodeSalt`
 *   with its own to learn whether its set is the one that landed
 * @throws DocumentNotFoundError when the account is gone, which `isLostRace` recognises
 */
export const persistTwoFactorWrite = (
    user: UserDocument,
    options: TwoFactorWriteOptions = {}
): Promise<TwoFactorWriteOutcome> =>
    writeTwoFactorOutcome(user, options).then((outcome) => {
        adoptTwoFactorOutcome(user, outcome, options);
        return outcome;
    });

/**
 * {@link persistTwoFactorWrite} without adopting the outcome, for a write that joins the caller's
 * transaction. A transaction callback the driver retries finds the copy still unsettled and plans
 * the same write again; the caller adopts with {@link adoptTwoFactorOutcome} once it committed.
 *
 * @param user - the loaded copy, credentials included, as the request left it
 * @param options - methods removed, and whether to discard or mint backup codes inside the write
 * @param session - the caller's open transaction
 * @returns what is stored after the write
 * @throws DocumentNotFoundError when the account is gone, which `isLostRace` recognises
 */
export const writeTwoFactorOutcome = (
    user: UserDocument,
    options: TwoFactorWriteOptions = {},
    session?: ClientSession
): Promise<TwoFactorWriteOutcome> => {
    const write = planTwoFactorWrite(user, options);
    if (isEmptyWrite(write))
        return Promise.resolve({
            enabledAt: user.twoFactorEnabledAt,
            backupCodeSalt: user.twoFactorBackupCodeSalt,
            backupCodeCount: user.twoFactorBackupCodes.length
        });

    return userRepository.writeTwoFactor(user.id, write, session).then((outcome) => {
        // The error Mongoose's own `save` raises for a vanished row, so `isLostRace` treats both alike.
        if (!outcome) throw new MongooseError.DocumentNotFoundError(user.id);
        return outcome;
    });
};

/**
 * Park a new authenticator secret beside the armed one: the old app keeps signing in until the
 * confirm swaps this one in. Replaces an earlier pending secret.
 *
 * @param user - the account; the copy is left as it is, since the pending slot is written apart
 * @param pending - the encrypted secret and its own id, the AAD it was encrypted under
 * @param startedAt - when the replace started
 * @throws DocumentNotFoundError when the account is gone, which `isLostRace` recognises
 */
export const setPendingAuthenticator = (
    user: UserDocument,
    pending: { _id: Types.ObjectId; secret: string },
    startedAt: Date
): Promise<void> =>
    userRepository.setPendingAuthenticator(user.id, { ...pending, startedAt }).then((found) => {
        if (!found) throw new MongooseError.DocumentNotFoundError(user.id);
    });

/**
 * Swap the pending authenticator in for the armed one, in one filtered write (see
 * `userRepository.swapAuthenticator`). On success the copy takes the stored flag and any minted
 * codes, exactly as {@link persistTwoFactorWrite} does.
 *
 * @param user - the account, carrying the pending entry it was loaded with
 * @param swap - the pending id, the cut-offs, the matched step and the optional first code set
 * @param session - the caller's transaction: the session epoch moves in it, beside the swap
 * @returns what is stored after the swap, or `undefined` when the pending entry no longer
 *   qualifies (replaced, expired, older than the session epoch, or cleared)
 */
export const swapAuthenticator = (
    user: UserDocument,
    swap: AuthenticatorSwap & { pendingId: string; notBefore: Date },
    session?: ClientSession
): Promise<TwoFactorWriteOutcome | undefined> =>
    userRepository.swapAuthenticator(user.id, swap, session).then((outcome) => {
        if (outcome)
            adoptTwoFactorOutcome(
                user,
                outcome,
                swap.mintCodes ? { mintCodes: swap.mintCodes } : {}
            );
        return outcome;
    });

/**
 * Persist the 2FA changes a request made on its loaded copy, where no session ends with them:
 * `account` calls this for a factor setup, a delivered code sent, a sign-in's second factor, a code
 * proof and what a wrong code spent. Arming, removing, disabling and new backup codes use
 * {@link writeTwoFactorOutcome}, in their own transaction. This writes only what changed, per
 * method and in one atomic update, so a request holding an older copy cannot undo what a concurrent
 * one wrote (a claimed TOTP step above all) nor fail it with a lost-race error. A write that changes
 * nothing sends nothing.
 *
 * The armed flag is not the copy's to say: the database derives it from the entries as stored,
 * and the copy takes the result back. See {@link persistTwoFactorWrite} for what that returns.
 *
 * @param user - the loaded copy, credentials included, as the request left it
 * @param dropped - the methods the request removed from the copy, or `'all'` for a disable;
 *   the copy no longer holds them, so the write cannot find them by itself
 * @returns `user`, settled: nothing a later persist would resend. An empty write leaves only the
 *   mirrored `lastUsedStep` marked, which no plan ever sends
 * @throws DocumentNotFoundError when the account is gone, which `isLostRace` recognises
 */
export const persistTwoFactorMethods = (
    user: UserDocument,
    dropped: readonly string[] | 'all' = []
): Promise<UserDocument> => persistTwoFactorWrite(user, { dropped }).then(() => user);

/**
 * Write the step-up code `account/services/reauth.ts` just armed on the loaded document. The
 * arming stays `account`'s; this only stores it, without moving `updatedAt` or `editRevision`.
 *
 * @param user - the account, whose `reauthCode` carries the new code
 * @throws {MongooseError.DocumentNotFoundError} when the account no longer exists
 */
export const armReauthCode = (user: UserDocument): Promise<void> => {
    const { codeHash, codeExpiresAt, codeSentAt, codeAttempts } = user.reauthCode ?? {};
    return userRepository
        .armReauthCode(user.id, { codeHash, codeExpiresAt, codeSentAt, codeAttempts })
        .then((found) => {
            if (!found) throw new MongooseError.DocumentNotFoundError(user.id);
            user.unmarkModified('reauthCode');
        });
};

/**
 * Bring a loaded copy in line with a delivered code that was just spent, and leave it unmodified
 * so the request's later 2FA write does not send the stale fields back.
 */
const mirrorSpentCode = (user: UserDocument, slot: DeliveredCodeSlot): void => {
    if (slot.kind === 'reauth') {
        user.reauthCode = undefined;
        user.unmarkModified('reauthCode');
        return;
    }
    const entry = user.twoFactorMethods.find((candidate) => candidate.method === slot.method);
    if (!entry) return;
    clearDeliveredCode(entry);
    markEntryWritten(entry);
};

/**
 * Spend the delivered code in `slot`, atomically: `false` means a parallel request already did, or
 * the code expired, was replaced or ran out of attempts since this copy was loaded.
 *
 * @param user - the account, carrying its credential fields
 * @param slot - where the code lives
 * @param hash - the stored digest the caller matched
 * @param maxAttempts - the ceiling on wrong guesses
 * @param now - the clock the expiry is judged against
 */
export const spendDeliveredCode = (
    user: UserDocument,
    slot: DeliveredCodeSlot,
    hash: string,
    maxAttempts: number,
    now: Date = new Date()
): Promise<boolean> =>
    userRepository.spendDeliveredCode(user.id, slot, hash, now, maxAttempts).then((spent) => {
        if (spent) mirrorSpentCode(user, slot);
        return spent;
    });

/**
 * Count one wrong guess against the code `hash` in `slot`; the code is burned once the stored
 * counter reaches `maxAttempts`. The loaded copy is left as it was.
 *
 * @param user - the account
 * @param slot - where the code lives
 * @param hash - the code in flight the guess was made against
 * @param maxAttempts - the ceiling on wrong guesses
 */
export const recordDeliveredMiss = (
    user: UserDocument,
    slot: DeliveredCodeSlot,
    hash: string,
    maxAttempts: number
): Promise<void> => userRepository.recordDeliveredMiss(user.id, slot, hash, maxAttempts);

/**
 * Reserve one wrong-code attempt against the account's armed 2FA, before any code is compared.
 * `reserved: false` means locked: the caller must refuse without comparing. `lockedNow` is true
 * for exactly the reservation that tripped the lock. The policy is `account`'s, passed in.
 *
 * @param id - the account
 * @param policy - reservations a window may hand out before it locks, and the first and longest lock
 */
export const reserveMfaAttempt = (id: string, policy: MfaLockPolicy): Promise<MfaReservation> =>
    userRepository.reserveMfaAttempt(id, policy);

/**
 * Count one wrong code in the account's running total — only for a miss that compared a readable
 * app or a live emailed code.
 *
 * @returns the total after this miss
 */
export const countFactorMiss = (id: string): Promise<number> => userRepository.countFactorMiss(id);

/** Clear the 2FA attempt counter and lock — after a right code, or a completed password reset. */
export const resetMfaAttempts = (id: string): Promise<void> => userRepository.resetMfaAttempts(id);

/**
 * Take a TOTP time step for one method entry, found by its `_id`, atomically. `false` means a
 * concurrent request (or a replay) already holds that step or a later one, or that the entry was
 * swapped out meanwhile.
 */
export const claimTotpStep = (id: string, entryId: string, step: number): Promise<boolean> =>
    userRepository.claimTotpStep(id, entryId, step);

/**
 * Spend one backup code, atomically: `false` means a concurrent request already did (or the set
 * was regenerated). On success the loaded copy is brought in line and left unmodified, so the
 * request's later 2FA write does not send the list again.
 *
 * @param user - the account, carrying its credential fields
 * @param digest - the matching stored digest, from `hashBackupCode`
 */
export const spendBackupCode = (user: UserDocument, digest: string): Promise<boolean> =>
    userRepository.spendBackupCode(user.id, digest).then((spent) => {
        if (spent) {
            user.twoFactorBackupCodes = user.twoFactorBackupCodes.filter(
                (stored) => stored !== digest
            );
            user.unmarkModified('twoFactorBackupCodes');
        }
        return spent;
    });

/**
 * Move the account's session epoch to `max(at, stored + 1 ms)`: every session minted under an
 * earlier epoch stops working, and the epoch never goes down. The ONE function that moves it
 * (the restored-database `setOwnerDeletionState` apart). The funnel for every "I may be
 * compromised" event: logout-all, a password change or reset, a 2FA factor change, an email
 * change, detected refresh reuse.
 *
 * @param id - the account
 * @param at - the moment the sessions end
 * @param session - the transaction this write belongs to, when the caller owns one
 * @returns the epoch now stored, which a caller announces and a re-minted session carries
 * @throws DocumentNotFoundError when the account is gone, which `isLostRace` recognises
 */
export const bumpSessionEpoch = (
    id: string,
    at: Date = new Date(),
    session?: ClientSession
): Promise<Date> =>
    userRepository.bumpSessionEpoch(id, at, session).then((epoch) => {
        if (!epoch) throw new MongooseError.DocumentNotFoundError(id);
        return epoch;
    });

/**
 * Stamp the account's last proof of life — a session was minted or refreshed. Throttled to one
 * write a day in the repository, so a caller may call it on every mint without counting.
 * @param id - the account
 */
export const touchLastActive = (id: string): Promise<void> =>
    userRepository.touchLastActive(id, new Date());

/**
 * Forget what every ended undo window left behind — the end of the `changed` state. Whole
 * collection: the nightly previous-email sweep is the only caller.
 *
 * @param now - the moment a window is compared against
 * @returns how many accounts were cleared
 */
export const clearLapsedPreviousEmail = (now: Date): Promise<number> =>
    userRepository.clearLapsedPreviousEmail(now);
