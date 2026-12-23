/**
 * @module
 * The doors `account` reaches the user record through for what the admin doors (`updateById`,
 * `removeById`) cannot serve: the owner editing their own profile, the owner's scheduled deletion
 * (lock, restore, and the purge once its grace has run out), and the inactivity reaper's two
 * deletes.
 *
 * Each door narrows the raw `update` / `remove` it wraps. Those two skip the ban check and the
 * staff protection the admin doors enforce, so they stay `@internal` and only these reach them.
 */

import type { ResponseSuccess, ResponseReject } from '@infrastructure/http/response';
import type { CallerContext } from '@types';
import { accessService } from '@modules/access';
import { withTransaction } from '@infrastructure/runtime/database';
import { announceWithin, nudgeOutbox } from '@kernel/outbox';
import { recordAudit } from '@infrastructure/observability/audit';
import { usersAuditActions } from '../audit';
import type { ClientSession } from 'mongoose';
import type { UserDocument } from '../model';
import { update, type SaveHook } from './update';
import { remove, erase } from './remove';
import { userRepository } from '../repository';
import { USER_DELETION_SCHEDULED } from '../events';
import { bumpSessionEpoch } from './credentials';
import { addressesOf, erasureSubjectOf } from './personal-data-subject';

/**
 * What the owner may write on their own profile: everything an admin edit carries except `active`.
 * A profile edit can therefore never ban, or unban, the account it belongs to; `role` is not in
 * {@link update}'s data either.
 */
export type OwnProfileData = Omit<Parameters<typeof update>[1], 'active'>;

/**
 * Save the owner's edit to their own profile.
 *
 * @param user - the loaded account, the caller's own
 * @param data - the validated profile fields; no `active`, no `role`
 * @param alsoInSave - a write that commits with the save (an outbox row), or `undefined`
 */
export const updateOwnProfile = (
    user: UserDocument,
    data: OwnProfileData,
    alsoInSave?: SaveHook
): Promise<ResponseSuccess<UserDocument> | ResponseReject> => update(user, data, alsoInSave);

/**
 * Soft-delete an account the inactivity reaper found idle past its warning. The reaper hands a
 * system context, so the trail records `SYSTEM_USER_SOFT_DELETED` and the row is stamped as the
 * reaper's own, which is what later lets {@link eraseInactive} take it.
 *
 * Rejects for an account that was never warned (the warning is the notice that makes this
 * deletion fair): the reaper's read only returns warned accounts, so that is a misuse.
 * Resolves `false` for one that holds a staff role: the reaper reads customers only, so a role
 * granted between its read and this call is a race, and the cost of deleting it is a
 * locked-out administrator.
 *
 * @param user - an account the reaper's read returned (customers only)
 * @param context - the reaper's system context
 * @returns whether the account was soft-deleted; `false` when it holds a staff role
 * @throws {Error} (as a rejection) when the account was never warned
 */
export const softDeleteInactive = (
    user: UserDocument,
    context: CallerContext
): Promise<boolean> => {
    if (!user.inactivityWarnedAt)
        return Promise.reject(
            new Error('The inactivity reaper may only delete an account it has warned.')
        );

    return accessService
        .holdsStaffRole(String(user._id))
        .then((staff) => (staff ? false : remove(user, false, context).then(() => true)));
};

/**
 * Hard-delete an account the reaper soft-deleted itself, once its grace has run out. A row
 * soft-deleted by anyone else (an admin deleting an account is a decision to keep it restorable)
 * rejects, so the reaper can never finish what it did not start.
 *
 * @param user - an account the reaper's read returned
 * @param context - the reaper's system context
 * @returns whether THIS call erased the account
 * @throws {Error} (as a rejection) when the reaper did not soft-delete the account
 */
export const eraseInactive = (user: UserDocument, context: CallerContext): Promise<boolean> => {
    if (user.deletedBy !== 'reaper')
        return Promise.reject(
            new Error('The inactivity reaper may only erase an account it soft-deleted.')
        );
    return erase(user, context);
};

/**
 * Lock the caller's own account and promise its erasure at `purgeAt`: one transaction that stamps
 * `deletedAt`, `deletedBy: 'owner'` and `purgeAt` and moves the session epoch, so every token the
 * account holds dies with it; `user.deletion_scheduled` commits with it. It does not go through {@link remove}, which would audit an admin
 * action; the account's caller records the owner's own.
 *
 * @param user - the loaded account, the caller's own
 * @param requestedAt - when the owner asked; becomes `deletedAt`
 * @param purgeAt - when the erasure falls due, decided by the caller (the grace rule is `account`'s)
 * @param alsoInTransaction - a write that must commit with the lock or not at all (`account`'s
 *   erasure-ledger row)
 */
export const scheduleOwnDeletion = (
    user: UserDocument,
    requestedAt: Date,
    purgeAt: Date,
    alsoInTransaction?: InTransaction
): Promise<UserDocument> => {
    user.deletedAt = requestedAt;
    user.deletedBy = 'owner';
    user.purgeAt = purgeAt;
    return withTransaction((session) =>
        announceWithin(
            session,
            () =>
                bumpSessionEpoch(user.id, requestedAt, session).then(() =>
                    userRepository.save(user, session)
                ),
            (saved) => ({
                name: USER_DELETION_SCHEDULED,
                payload: { userId: String(saved._id) },
                aggregateId: String(saved._id)
            })
        ).then((saved) =>
            (alsoInTransaction ? alsoInTransaction(session) : Promise.resolve()).then(() => saved)
        )
    ).then((saved) => {
        // After the commit, never inside: the relay reads what the transaction wrote.
        nudgeOutbox();
        return saved;
    });
};

/**
 * Bring back an account whose owner scheduled its deletion, if the grace has not run out. The
 * state itself is the proof: callers hold it through a spent link or a passed sign-in. Sessions
 * stay dead; the owner signs in afresh.
 *
 * @param user - the account to restore
 * @param now - the moment to judge `purgeAt` against
 * @param session - the caller's transaction: the restore joins it, and so does the caller's own
 *   write (`account`'s erasure-ledger row, the spent link)
 * @returns whether THIS call restored it; `false` once the purge is due, or if another restore won
 */
export const restoreOwnAccount = (
    user: UserDocument,
    now: Date,
    session: ClientSession
): Promise<boolean> => userRepository.restoreScheduledDeletion(user.id, now, session);

/**
 * Hard-delete an account whose owner-scheduled grace has run out: the purge job's door. The first
 * write of the transaction is a claim on `purgeAt <= now`, so a restore that got there first
 * wins and this resolves `false`. The context is the job's system one, so the trail says
 * `SYSTEM_USER_ERASED`, not an admin erase.
 *
 * @param user - an account the due read returned
 * @param context - the purge job's system context
 * @param now - the moment `purgeAt` is judged against; app time, never the database's clock
 * @returns whether THIS call erased it; `false` when a restore won the claim
 */
export const eraseScheduledDeletion = (
    user: UserDocument,
    context: CallerContext,
    now: Date = new Date()
): Promise<boolean> =>
    erase(user, context, (session) => userRepository.claimScheduledErasure(user.id, now, session));

/**
 * Every owner-scheduled account whose grace has run out: the purge job's list. The repository is
 * not published, so the job reads through here.
 *
 * @param now - the moment `purgeAt` is judged against
 */
export const findDueScheduledDeletions = (now: Date = new Date()): Promise<UserDocument[]> =>
    userRepository.findScheduledDeletionsDue(now);

/** A write another module needs to commit in the same transaction as a lock change. */
type InTransaction = (session: ClientSession) => Promise<void>;

/**
 * Refuse any caller but the system one. The two restore doors below rewrite an account's fate from
 * a ledger, which only `ops:reapply-erasures` may do; a published door that took any caller would
 * let a sibling module set a `purgeAt` or erase an account.
 *
 * @param context - who is asking
 * @throws {Error} when the caller is not the system
 */
const requireSystemCaller = (context: CallerContext): void => {
    if (!context.caller.system)
        throw new Error('Only the system caller may rewrite an account from the erasure ledger.');
};

/**
 * Erase an account again on a restored database, keeping the date it was first erased on. The
 * door `ops:reapply-erasures` uses: a restore brought the account back, the erasure ledger says
 * it was erased.
 *
 * @param userId - the account the ledger names
 * @param erasedAt - the original erasure date, so the clocks the erasure starts do not restart
 * @param context - the operator's system context; any other caller is refused
 * @returns `null` when the restored database does not hold the account (nothing to erase), else
 *   the addresses it was reachable at, for the restore's final sweep of held jobs
 */
export const eraseAgain = (
    userId: string,
    erasedAt: Date,
    context: CallerContext
): Promise<{ addresses: string[] } | null> => {
    requireSystemCaller(context);
    return userRepository.findById(userId).then((user) => {
        if (!user) return null;
        // Read before the erase: the document, and with it its addresses, is gone afterwards.
        return erasureSubjectOf(user).then((subject) =>
            erase(user, context, undefined, erasedAt).then(() => ({
                addresses: addressesOf(subject)
            }))
        );
    });
};

/**
 * Put an account's owner-deletion lock back as the erasure ledger remembers it, on a restored
 * database: set it to the stored dates, or clear it. The door `ops:reapply-erasures` uses, since
 * {@link restoreOwnAccount} refuses once `purgeAt` has passed. Records the change in the audit trail.
 *
 * @param userId - the account the ledger names
 * @param schedule - the stored dates the owner was promised, or `null` for "canceled"
 * @param context - the operator's system context; any other caller is refused
 * @returns `null` when the database does not hold the account; else whether it changed
 */
export const restoreDeletionState = (
    userId: string,
    schedule: { requestedAt: Date; purgeAt: Date } | null,
    context: CallerContext
): Promise<boolean | null> => {
    requireSystemCaller(context);
    return userRepository.findById(userId).then((user) => {
        if (!user) return null;
        return userRepository.setOwnerDeletionState(userId, schedule).then((changed) => {
            if (changed)
                recordAudit(context, {
                    action: usersAuditActions.SYSTEM_USER_DELETION_LOCK_RESTORED,
                    outcome: 'success',
                    targetType: 'user',
                    targetId: userId,
                    metadata: { locked: schedule !== null }
                });
            return changed;
        });
    });
};
