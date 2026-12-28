/**
 * @module
 * Soft and hard delete, restore, and the erasure cascade a hard delete runs.
 */

import type { ClientSession } from 'mongoose';
import { t } from '@infrastructure/i18n';
import {
    generateSuccess,
    generateReject,
    type ResponseSuccess,
    type ResponseReject
} from '@infrastructure/http/response';
import { imageStore } from '@infrastructure/adapters/image-store';
import { withTransaction } from '@infrastructure/runtime/database';
import { announceInTransaction, enqueueOutboxEvent, nudgeOutbox } from '@kernel/outbox';
import { recordAudit } from '@infrastructure/observability/audit';
import { deleteJobsMentioning } from '@infrastructure/persistence/job-store';
import type { CallerContext } from '@types';
import { logger } from '@infrastructure/adapters/logger';
import type { AfterErase } from '@kernel/registry';
import { ERROR_CODES } from '@api/error-codes';
import type { UserDocument } from '../model';
import { userRepository } from '../repository';
import { personalDataErasers } from '../erasure-registry';
import { usersAuditActions } from '../audit';
import { USER_DELETION_CANCELED, USER_ERASED, USER_REMOVED } from '../events';
import { bumpSessionEpoch } from './credentials';
import { withClearedAccount } from './cleared-account';
import { addressesOf, erasureSubjectOf } from './personal-data-subject';

/**
 * Runs every registered `personalData.erase` hook and then deletes the user document
 * itself, all inside `session`'s transaction — each module's own erasure and the rest
 * either all happen or none do, and a crash mid-cascade leaves no half-erased account.
 *
 * Sequential, not `Promise.all`: a `ClientSession` runs ONE operation at a time, and two erasers
 * racing on it fails with a confusing "sharded cluster" error that has nothing to do with
 * sharding.
 *
 * @param erasedAt - the original erasure date, on a repeat erasure after a restore
 * @returns the work the erasers asked to run once this commits
 */
const runErasureCascade = async (
    user: UserDocument,
    session: ClientSession,
    erasedAt?: Date
): Promise<AfterErase[]> => {
    const deferred: AfterErase[] = [];
    const subject = await erasureSubjectOf(user, erasedAt, session);
    for (const erase of personalDataErasers()) {
        const afterErase = await erase(subject, session);
        if (afterErase) deferred.push(afterErase);
    }
    // Jobs held while the broker was down keep an address, never an id: no eraser can find them.
    await deleteJobsMentioning(addressesOf(subject), session);
    await userRepository.deleteOne(user, session);
    /**
     * Committed with the erasure, so the third-party deletion exists exactly when the erasure
     * does and is retried by the outbox, never lost with a crash after the commit.
     */
    await enqueueOutboxEvent(USER_ERASED, { userId: user.id }, user.id, session);
    return deferred;
};

/**
 * Runs the work the erasers deferred, once the transaction has committed.
 *
 * Never rejects: the account is already gone, so a failure here cannot become a failed erasure.
 * Each one is caught alone, so a failing step does not skip the ones after it; the log is the only
 * signal a human gets.
 *
 * @param userId - the erased account, for the log line
 * @param deferred - what the erasers returned
 */
const runAfterErase = (userId: string, deferred: readonly AfterErase[]): Promise<void> =>
    Promise.all(
        deferred.map((afterErase) =>
            afterErase().catch((error: unknown) => {
                // Stryker disable all
                logger.error({ message: 'Post-erasure step failed.', userId, error });
                // Stryker restore all
            })
        )
    ).then(() => undefined);

/**
 * The hard delete: cascade, commit, then the work the erasers deferred, the image and the audit row.
 *
 * @internal Beneath `remove` and the purge door; unpublished for the same reason `remove` is.
 *
 * @param claim - the first write of the transaction, when the erasure must be won against a
 * concurrent writer (the scheduled purge against a restore). Resolving `false` abandons the
 * erasure with nothing deleted.
 * @param erasedAt - the original erasure date, only for a repeat erasure on a restored database
 * @returns whether THIS call erased the account; `false` only when a claim was lost
 */
export const erase = (
    user: UserDocument,
    context?: CallerContext,
    claim?: (session: ClientSession) => Promise<boolean>,
    erasedAt?: Date
): Promise<boolean> =>
    withTransaction((session) =>
        (claim ? claim(session) : Promise.resolve(true)).then((won) =>
            won ? runErasureCascade(user, session, erasedAt) : undefined
        )
    ).then((deferred) => {
        if (!deferred) return false;
        nudgeOutbox();
        return runAfterErase(user.id, deferred)
            .then(() => imageStore.remove(user.imageUrl))
            .then(() => {
                recordAudit(context, {
                    action: context?.caller.system
                        ? usersAuditActions.SYSTEM_USER_ERASED
                        : usersAuditActions.ADMIN_USER_ERASED,
                    outcome: 'success',
                    targetType: 'user',
                    targetId: user.id,
                    metadata: { hardDelete: true }
                });
            })
            .then(() => true);
    });

/**
 * Remove a user document (soft or hard delete). Soft delete stamps `deletedAt` once;
 * `restoreById` undoes it. A hard delete runs the erasure cascade, `access`'s hook included, so
 * every membership the account holds (a tenant seat AND a platform one) goes in the same
 * transaction as the row. Only the hard path does, since a soft delete is a restore waiting to
 * happen.
 *
 * @see docs/modules/users.md#soft-delete-vs-erasure
 * @internal The step beneath `removeById` (which refuses a staff account the caller may not
 * manage) and the named doors (`softDeleteInactive`, `eraseInactive`, and `erase` for the purge).
 * Unpublished, a sibling could erase an administrator with no check.
 *
 * @param context - who did this. Absent for a caller with no request behind it that also has no
 * stake in the trail (a test, a script's dry run). Present and `caller.system` for the inactivity
 * reaper, which records `SYSTEM_USER_SOFT_DELETED`/`SYSTEM_USER_ERASED` rather than an `admin.*`
 * action — nobody was at the keyboard. Present and NOT `caller.system` for the admin
 * `DELETE /users(/:id)` route, which records `ADMIN_USER_SOFT_DELETED`/`ADMIN_USER_ERASED`.
 */
export const remove = (
    user: UserDocument,
    hardDelete = false,
    context?: CallerContext
): Promise<ResponseSuccess<UserDocument> | ResponseSuccess<undefined> | ResponseReject> => {
    // No claim, so this erasure cannot lose one: it always erases.
    if (hardDelete) return erase(user, context).then(() => generateSuccess(undefined, 200));

    // Already deleted: nothing to do. DELETE must be safe to retry; undoing it is `restoreById`.
    if (user.deletedAt) return Promise.resolve(generateSuccess(user, 200));

    user.deletedAt = new Date();
    // Only the reaper's own soft delete may later be hard-deleted by it.
    if (context?.caller.system) user.deletedBy = 'reaper';
    // The epoch moves in the same transaction, so a restore does not bring the old tokens back.
    return announceInTransaction(
        (session) =>
            bumpSessionEpoch(user.id, new Date(), session).then(() =>
                userRepository.save(user, session)
            ),
        (saved) => ({
            name: USER_REMOVED,
            payload: { userId: String(saved._id) },
            aggregateId: String(saved._id)
        })
    ).then((saved) => {
        recordAudit(context, {
            action: context?.caller.system
                ? usersAuditActions.SYSTEM_USER_SOFT_DELETED
                : usersAuditActions.ADMIN_USER_SOFT_DELETED,
            outcome: 'success',
            targetType: 'user',
            targetId: user.id,
            metadata: { hardDelete: false }
        });
        return generateSuccess(saved, 200);
    });
};

/**
 * Cancel a deletion the account's owner asked for, if its grace has not run out. The clear is
 * conditional on `purgeAt > now`, the mirror of the purge's claim, so it can never both match;
 * `user.deletion_canceled` commits with it, and `account` drops the restore link and tells the
 * owner.
 *
 * @param user - the loaded account, soft-deleted by its owner
 * @param context - the staff caller
 * @returns the restored user, or 409 `USER_ERASURE_DUE` once the grace has run out
 */
const restoreScheduled = (
    user: UserDocument,
    context: CallerContext
): Promise<ResponseSuccess<UserDocument> | ResponseReject> => {
    const now = new Date();
    const due = generateReject(409, [
        { code: ERROR_CODES.USER_ERASURE_DUE, message: t('users.erasure-due') }
    ]);
    if (!user.purgeAt || user.purgeAt <= now) return Promise.resolve(due);

    return announceInTransaction(
        (session) =>
            userRepository
                .restoreScheduledDeletion(user.id, now, session)
                .then((restored) => (restored ? user.id : null)),
        (id) => ({
            name: USER_DELETION_CANCELED,
            payload: { userId: id, canceledAt: now.toISOString() },
            aggregateId: id
        })
    ).then((id) => {
        if (id === null) return due;

        recordAudit(context, {
            action: usersAuditActions.ADMIN_USER_RESTORED,
            outcome: 'success',
            targetType: 'user',
            targetId: user.id,
            metadata: { scheduledErasure: true }
        });
        return userRepository
            .findById(user.id)
            .then((restored) => generateSuccess(restored ?? user, 200));
    });
};

/**
 * Undo a soft delete. The account's sessions stay revoked: the owner logs in again. An account its
 * owner asked to delete is restored too, while its grace runs ({@link restoreScheduled}).
 *
 * @param id - the user to restore
 * @param context - the caller: records `ADMIN_USER_RESTORED`, and is judged against the account
 * @returns the restored user; 404 when there is none, 403 `ROLE_MANAGEMENT_REQUIRED` when the
 *   account holds a staff role the caller may not manage, 409 when it is not soft-deleted
 */
export const restoreById = (
    id: string,
    context: CallerContext
): Promise<ResponseSuccess<UserDocument> | ResponseReject> =>
    withClearedAccount(id, context, (user) => {
        if (!user.deletedAt)
            return generateReject(409, [
                { code: ERROR_CODES.USER_NOT_DELETED, message: t('users.not-deleted') }
            ]);
        if (user.deletedBy === 'owner') return restoreScheduled(user, context);

        user.deletedAt = undefined;
        user.deletedBy = undefined;
        // Else the reaper's next run finds the old warning, or the old quiet stretch, and locks it again.
        user.inactivityWarnedAt = undefined;
        user.lastActiveAt = new Date();
        // Likewise `reap:unverified-accounts`: without its dates the next run starts a fresh week.
        user.unverifiedDueAt = undefined;
        user.unverifiedRemindersDue = undefined;
        return userRepository.save(user).then((saved) => {
            recordAudit(context, {
                action: usersAuditActions.ADMIN_USER_RESTORED,
                outcome: 'success',
                targetType: 'user',
                targetId: user.id
            });
            return generateSuccess(saved, 200);
        });
    });

/**
 * Remove a user by ID (soft or hard delete). Fetches the document, refuses a staff account the
 * caller may not manage, then delegates to remove().
 * @param context - the caller: forwarded to {@link remove} for the audit row, and judged by {@link withClearedAccount}
 */
export const removeById = (
    id: string,
    hardDelete = false,
    context: CallerContext
): Promise<ResponseSuccess<UserDocument> | ResponseSuccess<undefined> | ResponseReject> =>
    withClearedAccount(id, context, (user) => remove(user, hardDelete, context));
