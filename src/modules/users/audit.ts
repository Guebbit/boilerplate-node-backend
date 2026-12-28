/**
 * @module
 * Audit actions this module emits, declared by augmentation — see `modules/account/audit.ts` for
 * why, rather than a shared enum. Most are `admin.` because they are the admin-facing writes
 * to the user record; what a person does to their own account is `account`'s vocabulary.
 *
 * @see docs/modules/users.md#the-pipeline
 */

/** The audit action vocabulary this module owns. */
export const usersAuditActions = {
    /** Staff opened one account's detail — the read of personal data, not the list. */
    ADMIN_USER_VIEWED: 'admin.user.viewed',
    ADMIN_USER_CREATED: 'admin.user.created',
    ADMIN_USER_UPDATED: 'admin.user.updated',
    /**
     * Kept apart from a plain delete so the audit trail can answer "was an
     * erasure request actually discharged" — only the hard path scrubs the record; a soft delete
     * is a restore waiting to happen. `audit-logs/model.ts` types `action` as a widened `string`
     * precisely so a renamed action does not invalidate stored history.
     */
    ADMIN_USER_SOFT_DELETED: 'admin.user.soft_deleted',
    ADMIN_USER_ERASED: 'admin.user.erased',
    ADMIN_USER_RESTORED: 'admin.user.restored',
    /**
     * A job's own soft delete, the trail for the account it takes offline: the inactivity reaper's,
     * or the lock of an address never confirmed (`metadata.reason: 'unverified'`).
     */
    SYSTEM_USER_SOFT_DELETED: 'system.user.soft_deleted',
    /**
     * A hard delete with nobody at the keyboard, so not `admin.*`: the inactivity reaper's, or the
     * erasure of an address never confirmed.
     */
    SYSTEM_USER_ERASED: 'system.user.erased',
    /** `ops:reapply-erasures` set or cleared an owner's deletion lock on a restored database. */
    SYSTEM_USER_DELETION_LOCK_RESTORED: 'system.user.deletion_lock_restored',
    /**
     * A ban is its own action: `deactivate` (`services/activation.ts`) writes it, not the PUT.
     * Split from `ADMIN_USER_UPDATED` so the history answers "was this account banned" without a
     * reader having to diff two revisions of the row.
     */
    ADMIN_USER_BANNED: 'admin.user.banned',
    ADMIN_USER_UNBANNED: 'admin.user.unbanned'
} as const;

/** Registers this module's actions into the app-wide `AuditActionMap` union. */
declare module '@infrastructure/observability/audit' {
    interface AuditActionMap {
        users: (typeof usersAuditActions)[keyof typeof usersAuditActions];
    }
}
