/**
 * @module
 * Placed orders: admin write and soft delete, plus each account reading back its own. The
 * invariants — totals, legal status transitions, what cancelling restores — are in the
 * tactical-ddd page. Depends on products (a line copies the catalogue row's fields at purchase
 * time, through `productService`, into this module's OWN `orderLineProductSchema` — not
 * `products`' `productSchema`, so the embedded copy has nowhere to carry a live warehouse counter)
 * and inventory (a claim on units, released on cancel or `RESERVATION_EXPIRED`); cart depends on
 * this module in turn, keeping the import graph acyclic. `users` is reached two ways: the
 * `personalData.erase` hook below, for the detach-on-delete cascade, and `userService.getById`
 * (`services/crud.ts`, `services/cancel.ts`, `services/purchase-hold-records.ts`) for a buyer's
 * stored locale and the account a purchase hold is placed on — never a live account's
 * authorization state.
 *
 * No queue consumer of its own. `invoicing` depends on this module (for the VAT breakdown and an
 * auth-scoped order read) and reacts to `ORDER_STATUS_CHANGED` on its own — this module has no
 * import of, or wiring for, `invoicing` at all.
 *
 * @see docs/modules/orders-status-and-timeline.md#what-the-lifecycle-table-owns
 * @see docs/modules/invoicing.md#its-neighbourhood
 */

import path from 'node:path';
import type { AppModule, PublicEventTarget } from '@kernel/registry';
import { onDomainEvent, type DomainEventMap } from '@kernel/events';
import { RESERVATION_EXPIRED } from '@modules/inventory';
import { router } from './routes';
import { router as purchaseHoldRouter } from './purchase-hold-routes';
import { orderService } from './services';
/** Reached directly, never through this module's own barrel (CLAUDE.md, "Module barrels"). */
import { ORDER_CANCELED, ORDER_CREATED, ORDER_REDACTED, ORDER_STATUS_CHANGED } from './events';
import { ordersConfig } from './config';
import { ordersRateLimits } from './rate-limits';
import { ordersJobs } from './jobs';
import { ordersAuditActions } from './audit';

/**
 * This module's public (webhook-visible) events — `webhooks/services/publish.ts`
 * subscribes to these generically, through `kernel/registry.ts`'s `resolvePublicEvents`, instead
 * of importing `ORDER_CREATED` and siblings by name.
 *
 * `order.status_changed` is the one that ISN'T a straight rename: it derives `order.paid`,
 * filtered on `to` — "listeners filter on `to`; the event doesn't know who cares" — and produces
 * nothing for any other transition. Shipping is `delivery`'s own `shipment.*` pair.
 */
const publicEvents: Readonly<Record<string, PublicEventTarget>> = {
    [ORDER_CREATED]: {
        toPublicEvent: (payload: DomainEventMap[typeof ORDER_CREATED]) => ({
            eventType: 'order.created',
            data: { orderId: payload.orderId }
        })
    },
    [ORDER_STATUS_CHANGED]: {
        toPublicEvent: (payload: DomainEventMap[typeof ORDER_STATUS_CHANGED]) =>
            payload.to === 'paid'
                ? { eventType: 'order.paid', data: { orderId: payload.orderId } }
                : undefined
    },
    [ORDER_CANCELED]: {
        toPublicEvent: (payload: DomainEventMap[typeof ORDER_CANCELED]) => ({
            eventType: 'order.canceled',
            // The refund flag is a policy for `payments`; a subscriber hears `payment.refunded`.
            data: { orderId: payload.orderId, cause: payload.cause }
        })
    },
    [ORDER_REDACTED]: {
        toPublicEvent: (payload: DomainEventMap[typeof ORDER_REDACTED]) => ({
            eventType: 'order.redacted',
            data: { orderId: payload.orderId }
        })
    }
};

/** This module's manifest entry: routes, the order config gate, event subscriptions, and locales. */
export default {
    name: 'orders',
    mounts: [
        { basePath: '/orders', routes: router },
        { basePath: '/purchase-holds', routes: purchaseHoldRouter }
    ],
    jobs: ordersJobs,
    publicEvents,
    /** Bank transfer, the order rules and the order link: see `./config`. */
    config: [ordersConfig.slice],
    rateLimits: ordersRateLimits,
    /** The frozen addresses and the notes are PII-encrypted. */
    reencrypt: orderService.reencryptOrders,
    staffReadPurposes: { [ordersAuditActions.ADMIN_ORDER_VIEWED]: 'handling your order' },
    /**
     * The pause on the caller's checkout, for the cart banner: `GET /account` and the sign-in answers
     * ask each module for the members its own `openapi.root.yaml` adds to `AccountView`.
     */
    accountView: orderService.heldAccountView,
    personalData: [
        {
            section: 'orders',
            collect: (subject) => orderService.findOwnOrders(subject.userId),
            /**
             * Detach, never delete — the order survives the account, inside the same
             * hard-delete transaction. A never-paid order is also canceled, after the commit.
             * See `eraseUserOrders`.
             */
            erase: ({ userId }, session) => orderService.eraseUserOrders(userId, session),
            /** An inactive account keeps its orders and their link; only the PII clock starts. */
            minimise: orderService.startOrderPiiClock
        },
        {
            /**
             * The timeline of the same orders, in full: staff text and actors included, since
             * the export is the buyer's data and not the buyer's screen. Erased with the orders'
             * own detach (`eraseUserOrders` clears the actor), never separately.
             */
            section: 'orderTimeline',
            collect: (subject) => orderService.collectTimelineOf(subject.userId)
        },
        {
            /**
             * The pause on the account's checkout and the shop's review flag. Erased with the
             * account: its own row goes, and a hold it placed as staff loses the name.
             */
            section: 'purchaseHold',
            collect: (subject) => orderService.collectPurchaseHold(subject.userId),
            erase: ({ userId }, session) => orderService.erasePurchaseHold(userId, session)
        }
    ],
    /**
     * A hold that timed out takes its order with it — the units are already released by the
     * time this fires; what `inventory` cannot do is cancel an order without importing this
     * module. The SHOP is cancelling, not the customer, so the sweep acts as `SYSTEM_ACTOR`:
     * `expireReservationById` calls
     * back into `releaseForOrder`, which finds the hold already released, so the two paths
     * converge and neither can double-release.
     */
    subscribe: () => {
        onDomainEvent(RESERVATION_EXPIRED, ({ orderId }) =>
            orderService.expireReservationById(orderId)
        );
        /**
         * The buyer's mails, from this module's own facts — see `./services/notify.ts` and
         * `./services/cancel-mail.ts`.
         */
        onDomainEvent(ORDER_CREATED, orderService.mailOrderPlaced);
        /**
         * One handler for the event: the cancel mail and the shop's own pause after repeated buyer
         * cancellations (`./services/purchase-hold.ts`, which logs its own failure and never
         * rejects, so it cannot stall the mail or the order's later events).
         */
        onDomainEvent(ORDER_CANCELED, (payload) =>
            Promise.all([
                orderService.mailOrderCanceled(payload),
                orderService.considerPurchaseHold(payload)
            ]).then(() => undefined)
        );
    },
    locales: path.join(__dirname, 'locales'),
    templates: path.join(__dirname, 'templates'),
    /**
     * The order states the storefront and the admin both have a screen for.
     *
     * Every one is PRODUCED, not seeded — `scenarios/flows/shop-history.ts` reaches each by
     * driving the endpoints a person would, so the ids are minted at boot and served by
     * `GET /__test/scenario`. `tests/integration/scenarios/shop.test.ts` holds this list equal to
     * what the runner actually recorded, in both directions.
     */
    scenario: {
        shop: [
            'order.otherPending',
            'order.paid',
            'order.paidExpress',
            'order.shipped',
            /**
             * Shipped in part, held back by staff, and shipped in part with the rest canceled by
             * the buyer: the states splitting an order into shipments adds.
             */
            'order.partiallyFulfilled',
            'order.onHold',
            'order.remainderCanceled',
            'order.delivered',
            /**
             * One delivered order per withdrawal state, aged from the period: open (1 day back),
             * last day (exactly `period` days back, closes at the end of today UTC), closed.
             */
            'order.withdrawal-open',
            'order.withdrawal-last-day',
            'order.withdrawal-closed',
            // Delivered today, so the withdrawal window is still open; `order.delivered` is weeks past it.
            'order.deliveredRecent',
            // Two lines (dog food ×2 and a filler ×1), delivered today: a return can pick part of a line.
            'order.deliveredTwoLines',
            // Delivered at the start of the shop's history, so its withdrawal window is long closed.
            'order.deliveredLongAgo',
            'order.canceled',
            'order.softDeleted',
            'order.paidOffline',
            'order.awaitingTransfer',
            /**
             * The three branches `./services/current.ts` can resolve a picture to, plus one order
             * that buys all three products at once so a single response shows every branch side
             * by side — see `shop-history.ts`.
             */
            'order.imageUnchanged',
            'order.imageReplaced',
            'order.productDeleted',
            'order.mixedImageStates'
        ]
    }
} satisfies AppModule;
