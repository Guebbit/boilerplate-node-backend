/**
 * @module
 * Audit actions this module emits, declared by augmentation — see `modules/account/audit.ts` for
 * why. A subscription's `url` and secret ring are exactly the kind of thing a data-protection
 * question gets asked about later, so every write against it is audited, not only the destructive
 * one, and so is the one read that hands a secret back.
 */

/** The audit action vocabulary this module owns. */
export const webhooksAuditActions = {
    ADMIN_WEBHOOK_SUBSCRIPTION_CREATED: 'admin.webhook_subscription.created',
    ADMIN_WEBHOOK_SUBSCRIPTION_UPDATED: 'admin.webhook_subscription.updated',
    ADMIN_WEBHOOK_SUBSCRIPTION_ENABLED: 'admin.webhook_subscription.enabled',
    ADMIN_WEBHOOK_SUBSCRIPTION_DISABLED: 'admin.webhook_subscription.disabled',
    ADMIN_WEBHOOK_SUBSCRIPTION_SECRET_ROTATED: 'admin.webhook_subscription.secret_rotated',
    ADMIN_WEBHOOK_SUBSCRIPTION_SECRET_REMOVED: 'admin.webhook_subscription.secret_removed',
    ADMIN_WEBHOOK_SUBSCRIPTION_SECRET_READ: 'admin.webhook_subscription.secret_read',
    ADMIN_WEBHOOK_SUBSCRIPTION_DELETED: 'admin.webhook_subscription.deleted',
    ADMIN_WEBHOOK_DELIVERY_REPLAYED: 'admin.webhook_delivery.replayed',
    /**
     * `system.` — no caller behind it: `services/attempt.ts`'s own consecutive-failure streak
     *  decided this, not a request. `actorUserId: 'system'` records that plainly rather than
     *  attributing it to whichever worker process happened to run the failing delivery.
     */
    SYSTEM_WEBHOOK_SUBSCRIPTION_AUTO_DISABLED: 'system.webhook_subscription.auto_disabled'
} as const;

/** Registers this module's actions into the app-wide `AuditActionMap` union. */
declare module '@infrastructure/observability/audit' {
    interface AuditActionMap {
        webhooks: (typeof webhooksAuditActions)[keyof typeof webhooksAuditActions];
    }
}
