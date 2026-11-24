/**
 * @module
 * Audit actions this module emits, declared by augmentation rather than a shared enum — see
 * `modules/account/audit.ts`. No `admin.`/`user.` prefix: `actorRole` on every record already
 * tells who did it, so `order.created` fires from both an admin write and a customer checkout,
 * not two different actions. Distinct from `cartCheckoutTotal`/`orderCreatedTotal`, which count
 * route requests, not this audit trail's orders.
 */

/** The audit action vocabulary this module owns. */
export const ordersAuditActions = {
    /** Staff opened someone else's order — `admin.` because only the wide read produces it. */
    ADMIN_ORDER_VIEWED: 'admin.order.viewed',
    /* Every customer's orders left the application as a file. `metadata` carries the filter and the row count, never a row. */
    ADMIN_ORDERS_EXPORTED: 'admin.orders.exported',
    ORDER_CREATED: 'order.created',
    ORDER_UPDATED: 'order.updated',
    ORDER_DELETED: 'order.deleted',
    ORDER_RESTORED: 'order.restored',
    /**
     * The one order write a customer performs. Audited because a canceled order is a support
     * question with a money answer — who canceled it, the customer or the shop, decides who owes
     * whom an apology. `actorRole` on the record carries who did it; `metadata` carries `cause`,
     * `refund` (whether the money went back) and `paid` (whether there was money to return).
     */
    ORDER_CANCELED: 'order.canceled',
    /* An admin skipped or corrected the normal lifecycle. `metadata` carries mode/from/to/reason. */
    ORDER_STATUS_OVERRIDDEN: 'order.status_overridden',
    /* Staff changed where an unshipped order ships. `metadata` never carries the address itself. */
    ADMIN_ORDER_ADDRESS_CORRECTED: 'admin.order.address_corrected',
    /* Staff changed who an order is invoiced to. `metadata` never carries the address or the VAT number. */
    ADMIN_ORDER_BILLING_CORRECTED: 'admin.order.billing_corrected',
    /* Staff wrote a note on an order. `metadata` carries the entry id and the text's LENGTH, never the text. */
    ADMIN_ORDER_NOTE_ADDED: 'admin.order.note_added',
    /* Staff withdrew a note's text. `metadata` carries the entry id and the withdrawn text's LENGTH. */
    ADMIN_ORDER_NOTE_DELETED: 'admin.order.note_deleted',
    /** Staff paused checkout for one account, with their own end date. */
    ADMIN_ORDER_PURCHASE_HOLD_SET: 'admin.order.purchase_hold_set',
    /**
     * Staff ended a hold, or cleared a review flag with no hold left in force: the review, and the
     * point the count restarts from. `metadata.inForce` tells the two apart.
     */
    ADMIN_ORDER_PURCHASE_HOLD_LIFTED: 'admin.order.purchase_hold_lifted',
    /** The shop paused checkout after repeated cancellations: nobody at the keyboard, so `system.*`. */
    SYSTEM_ORDER_PURCHASE_HOLD_SET: 'system.order.purchase_hold_set',
    /** The shop's rule flagged an account for staff review without pausing it (paid cancellations). */
    SYSTEM_ORDER_PURCHASE_HOLD_FLAGGED: 'system.order.purchase_hold_flagged'
} as const;

/** Registers this module's actions into the app-wide `AuditActionMap` union. */
declare module '@infrastructure/observability/audit' {
    interface AuditActionMap {
        orders: (typeof ordersAuditActions)[keyof typeof ordersAuditActions];
    }
}
