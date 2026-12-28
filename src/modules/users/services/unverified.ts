/**
 * @module
 * The writes behind `reap:unverified-accounts`, the end of an account whose address nobody
 * confirms: its reminders, its lock and its erasure. The confirm that opens it again is
 * `endUnverifiedClock` in `./credentials`. Every date is worked out by `account`, which owns the
 * settings; none of these checks a permission.
 *
 * @see docs/understand/data-retention-accounts.md#never-confirmed-locked-then-erased
 */

import type { ClientSession } from 'mongoose';
import type { CallerContext } from '@types';
import { accessService } from '@modules/access';
import { announceInTransaction } from '@kernel/outbox';
import { recordAudit } from '@infrastructure/observability/audit';
import { usersAuditActions } from '../audit';
import { USER_REMOVED } from '../events';
import type { UserDocument } from '../model';
import { userRepository, type UnverifiedDates } from '../repository';
import { bumpSessionEpoch } from './credentials';
import { customersOnly } from './reaper';
import { erase } from './remove';

/**
 * Let go of the clocks the job may no longer act on.
 *
 * @param all - the job is switched off: every account that is not deleted
 * @internal Rewrites many accounts at once with no check beneath; only the job may.
 */
export const forgetUnverifiedClocks = (all: boolean): Promise<void> =>
    userRepository.forgetUnverifiedClocks(all);

/**
 * Open, unconfirmed customers with no clock yet.
 *
 * @internal The job's own list; only `account` may read through it.
 */
export const findUnverifiedWithoutClock = (): Promise<UserDocument[]> =>
    userRepository.findUnverifiedWithoutClock().then(customersOnly);

/**
 * Start one account's clock.
 *
 * @internal Sets when an account is locked, on the caller's word alone.
 */
export const startUnverifiedClock = (id: string, clock: UnverifiedDates): Promise<void> =>
    userRepository.startUnverifiedClock(id, clock);

/**
 * Open, unconfirmed customers with a reminder that has come.
 *
 * @internal The job's own list; only `account` may read through it.
 */
export const findUnverifiedReminderDue = (now: Date): Promise<UserDocument[]> =>
    userRepository.findUnverifiedReminderDue(now).then(customersOnly);

/**
 * Claim the reminder that has come, before its mail is queued.
 *
 * @returns the account after the claim, with `pendingEmail`, or `null`
 * @internal Spends a reminder; only the job that then mails it may.
 */
export const claimUnverifiedReminder = (
    id: string,
    now: Date,
    session: ClientSession
): Promise<UserDocument | null> => userRepository.claimUnverifiedReminder(id, now, session);

/**
 * Open, unconfirmed accounts whose lock date has come, staff included: {@link lockUnverified}
 * takes those off the clock.
 *
 * @internal The job's own list; only `account` may read through it.
 */
export const findUnverifiedToLock = (now: Date): Promise<UserDocument[]> =>
    userRepository.findUnverifiedToLock(now);

/**
 * Lock one account for never confirming its address: deleted as `unverified`, sessions ended,
 * `user.removed` announced in the same transaction. Not through `remove`: it stamps every system
 * caller `reaper`, and the quiet-accounts job would then erase the account on its own dates.
 *
 * A staff account is left alone and taken off the clock.
 *
 * @param user - an account {@link findUnverifiedToLock} returned
 * @param eraseAt - when it is erased if nobody confirms
 * @param context - the job's system context
 * @param now - app time, never the database's
 * @returns whether THIS call locked it
 * @internal Locks an account with no permission check; only the job may.
 */
export const lockUnverified = (
    user: UserDocument,
    eraseAt: Date,
    context: CallerContext,
    now: Date
): Promise<boolean> =>
    accessService.holdsStaffRole(user.id).then((staff) => {
        if (staff) return userRepository.dropUnverifiedClock(user.id).then(() => false);

        return announceInTransaction(
            (session) =>
                userRepository
                    .claimUnverifiedLock(user.id, { now, eraseAt }, session)
                    .then((won) =>
                        won ? bumpSessionEpoch(user.id, now, session).then(() => user.id) : null
                    ),
            (id) => ({ name: USER_REMOVED, payload: { userId: id }, aggregateId: id })
        ).then((id) => {
            if (id === null) return false;

            recordAudit(context, {
                action: usersAuditActions.SYSTEM_USER_SOFT_DELETED,
                outcome: 'success',
                targetType: 'user',
                targetId: id,
                metadata: { hardDelete: false, reason: 'unverified' }
            });
            return true;
        });
    });

/**
 * Accounts the job locked whose erasure date has come.
 *
 * @internal The job's own list; only `account` may read through it.
 */
export const findUnverifiedToErase = (now: Date): Promise<UserDocument[]> =>
    userRepository.findUnverifiedToErase(now).then(customersOnly);

/**
 * Erase an account the job locked and nobody confirmed. The first write of the transaction is a
 * claim, so a confirm that got there first wins.
 *
 * @returns whether THIS call erased it
 * @internal Hard-deletes an account with no permission check; only the job may.
 */
export const eraseUnverified = (
    user: UserDocument,
    context: CallerContext,
    now: Date
): Promise<boolean> =>
    erase(user, context, (session) => userRepository.claimUnverifiedErasure(user.id, now, session));

/**
 * Give an open account more time before its lock.
 *
 * @returns the account's date after the move, or `undefined` when it has no clock
 * @internal Moves a lock date; only `account`'s own flows may.
 */
export const postponeUnverified = (
    id: string,
    until: Date,
    session: ClientSession
): Promise<Date | undefined> => userRepository.postponeUnverified(id, until, session);
