/**
 * @module
 * Status moves other modules REPORT to `orders`, never request — `payments` settling money,
 * `delivery` recording a parcel's handover and arrival. `orders` is the only status writer in this
 * application; a reporting module asks for the move, this file decides whether it still applies
 * and announces it once it lands.
 *
 * @see docs/modules/orders-status-and-timeline.md#placement-and-permission
 */

import { announceInTransaction, announceWithin, type OutboxAnnouncements } from '@kernel/outbox';
import { inventoryService } from '@modules/inventory';
import { ORDER_CANCELED, ORDER_STATUS_CHANGED } from '../events';
import { OrderStatus } from '@types';
import type { ClientSession } from 'mongoose';
import type { OrderDocument } from '../model';
import { orderRepository } from '../repository';
import { statusChangedEvent } from './announce';
import { withTimeline } from './timeline';
import {
    ORDER_EVENTS,
    UNDELIVERABLE_EVENT,
    isDigitalOnlyOrder,
    isPayable,
    NO_FULFILLMENT,
    settlementFor,
    type OrderEventName,
    type TimelineEntryInput,
    conformityUntilFrom,
    deliveryClockFor,
    withdrawUntilFrom,
    type DeliveryClock,
    type StampedPaymentStatus,
    type StampedReturnStatus
} from '../domain';
import { withdrawalPeriodDays } from '../config';
import { CANCEL_CAUSES, afterCancel } from './cancel';

/**
 * The timeline row each system move leaves; `reopen` and `reship` leave none, the loss or the
 * return that caused them has its own.
 */
const MOVE_ROW = {
    process: 'processing',
    ship: 'shipped',
    reopen: undefined,
    reship: undefined
} as const;

/**
 * Write a move and announce it: inside the caller's transaction when it has one (the caller wakes
 * the relay after its commit), in a transaction of its own otherwise.
 * @param session - the caller's open transaction, if any
 * @param write - the conditional status write
 * @param announce - builds the event(s) from the order the write returned
 */
const announceMove = (
    session: ClientSession | undefined,
    write: (active: ClientSession) => Promise<OrderDocument | null>,
    announce: (order: OrderDocument) => OutboxAnnouncements<typeof ORDER_STATUS_CHANGED>
): Promise<OrderDocument | null> =>
    session ? announceWithin(session, write, announce) : announceInTransaction(write, announce);

/**
 * Make the move a named lifecycle event describes, and announce it once it lands — the shape every
 * move in this file shares, since each is `system` reporting a fact another module already
 * recorded, never a request a human made.
 *
 * `from`:      the event's own `from` set, so the table is the only place it is declared.
 * Conditional: two callers racing the same fact (a redelivered webhook, a retried delivery scan)
 *              land, and announce, it exactly once.
 *
 * @param orderId - the order to move
 * @param event - the lifecycle event making the move; a single-`from` one, since the announcement
 *   names the status the order left
 * @param session - the caller's transaction, when the move belongs to one; absent, it opens its own
 * @param actor - the person whose act caused the move, for the timeline; absent for the system
 * @returns the order as it now stands, or `null` if this call did not move it
 */
const markSystemMove = (
    orderId: string,
    event: 'process' | 'ship' | 'reopen' | 'reship',
    session?: ClientSession,
    actor?: string | null
): Promise<OrderDocument | null> => {
    const { from, to } = ORDER_EVENTS[event];
    return announceMove(
        session,
        withTimeline(
            (active) =>
                orderRepository.updateStatusIfIn(orderId, [...from], to, { session: active }),
            () => {
                const type = MOVE_ROW[event];
                return type ? [{ type, actor }] : [];
            }
        ),
        () => statusChangedEvent(orderId, from[0], to)
    );
};

/**
 * What a payment's retake of released units resolved to, short of `short` (which never gets here).
 */
type Retaken = Exclude<
    Awaited<ReturnType<typeof inventoryService.retakeReleasedForOrder>>,
    'short'
>;

/**
 * The tail of a late payment once its units are back: write the order `paid` and commit the
 * stock, or, when a racing move won the order meanwhile, give retaken units back.
 * @param orderId - the order the payment was for
 * @param retake - what the retake did; `none` means there was nothing to give back
 * @param movePaid - writes the order `paid`, `null` when it lost the race
 * @param session - the settlement's transaction
 */
const settleRetaken = (
    orderId: string,
    retake: Retaken,
    movePaid: () => Promise<OrderDocument | null>,
    session: ClientSession
): Promise<OrderDocument | null> =>
    movePaid().then((order) => {
        if (order) return inventoryService.commitForOrder(orderId, session).then(() => order);
        if (retake === 'none') return null;
        return inventoryService.releaseForOrder(orderId, 'release', session).then(() => null);
    });

/**
 * Report that a payment settled.
 *
 * Caller:     `payments`' `settlePayment`, the one place money is reconciled (see that module's
 *             docblock for why).
 * Write:      its own conditional write (`repository.ts`'s `markPaid`), not {@link markSystemMove}:
 *             `paid` is the one destination that stamps an extra fact (`paidAt`) in the same
 *             write, which `markSystemMove`'s shared `$set` has no slot for.
 * Invoice:    `invoicing` subscribes to the `ORDER_STATUS_CHANGED` event emitted below and issues
 *             the order's invoice.
 * Stock:      paid means stock committed, as canceled means stock released: the hold's
 *             `held → committed` claim lands in the same transaction as the status move.
 * Late money: money can land after the hold was released (the window closed, the cancel not yet
 *             run). The units are then taken again before the `paid` write: enough, and the order
 *             is paid as usual; short, it is not written `paid` and this answers `null`, so the
 *             payment is refunded and the late cancel ends the order.
 *
 * @see docs/modules/invoicing.md#issuing-a-document
 * @see docs/modules/inventory-reservations.md#money-can-land-on-a-released-hold-take-the-units-again
 * @internal Friend-only to `payments` (`friends/payments.ts`): it moves an order to paid unchecked.
 * @param orderId - the order the payment was for
 * @param paymentMethod - `card` when the provider took the money: the order then says so, even if
 *   checkout chose bank transfer (a customer who changed their mind). Offline money leaves the
 *   checkout choice alone — the payment row carries the recorded method
 * @param by - for the timeline: the `actor` who recorded offline money (absent for the provider
 *   and the system) and the `method` the payment row carries, which says how it was really paid
 * @param session - the settlement's transaction, when the move belongs to one; absent, the move
 *   opens its own. Inside one, the caller wakes the outbox relay once it has committed. The stock
 *   cache needs nothing from the caller: a preorder this payment serves announces itself, and
 *   `inventory` refreshes its own copy
 * @returns the order as it now stands, or `null` if it could no longer be paid
 */
export const markPaid = (
    orderId: string,
    paymentMethod?: 'card',
    by: { actor?: string | null | undefined; method?: string | undefined } = {},
    session?: ClientSession
): Promise<OrderDocument | null> => {
    const { from, to } = ORDER_EVENTS.pay;
    const movePaid = withTimeline(
        (active) => orderRepository.markPaid(orderId, from[0], paymentMethod, active),
        (order) => {
            const method = by.method ?? paymentMethod ?? order.paymentMethod;
            // No known method is the absent key, never `null`.
            return [{ type: 'paid', actor: by.actor, data: { ...(method ? { method } : {}) } }];
        }
    );
    return announceMove(
        session,
        (active) =>
            /**
             * An order that can no longer be paid (the sweep already canceled it) takes no units
             * back: the retake would reserve them and the cancel release them again, two ledger
             * rows for nothing. Only a payable order retakes.
             */
            orderRepository.findInSession(orderId, active).then((current) => {
                if (!current || !isPayable(current.status)) return null;
                /**
                 * Money that lands after the hold was released takes its units again FIRST.
                 * Short, the order is not written `paid`: `null` sends the payment down the
                 * refund path, and the late cancel ends the order. Retaken but the order was
                 * lost to a racing move meanwhile, the units go back: a canceled order never
                 * keeps stock.
                 */
                return inventoryService
                    .retakeReleasedForOrder(orderId, active)
                    .then((retake) =>
                        retake === 'short'
                            ? null
                            : settleRetaken(orderId, retake, () => movePaid(active), active)
                    );
            }),
        () => statusChangedEvent(orderId, from[0], to)
    );
};

/**
 * Report that fulfillment started on a paid order. Called by `delivery` (the process door,
 * `POST /orders/{id}/process`, and the progress sync); the admin override reaches `processing` too
 * but writes that move itself.
 * @param orderId - the order fulfillment started on
 * @param session - the caller's transaction, when this move belongs to one (a first
 *   shipment makes it implicitly); absent, the move opens its own
 * @param actor - the staff member who started it, for the timeline
 * @returns the order as it now stands, or `null` if it was not awaiting fulfillment
 */
export const markProcessing = (
    orderId: string,
    session?: ClientSession,
    actor?: string | null
): Promise<OrderDocument | null> => markSystemMove(orderId, 'process', session, actor);

/**
 * Report that the last unit left: nothing remains to ship anywhere. `delivery`'s shipping act
 * calls this inside its own transaction, after it has written the shipment — the shipment record
 * is the fact, this is the report of it. A shipment that leaves units behind never reaches here:
 * the order stays `processing`, and `fulfillmentStatus` says `partially_fulfilled`.
 * @param orderId - the order the shipment belongs to
 * @param session - the act's transaction; this move commits with the shipment or not at all
 * @param actor - the staff member who shipped, for the timeline
 * @returns the order as it now stands, or `null` if it was not awaiting shipment
 */
export const markShipped = (
    orderId: string,
    session?: ClientSession,
    actor?: string | null
): Promise<OrderDocument | null> => markSystemMove(orderId, 'ship', session, actor);

/**
 * Report that a shipment was reported lost while the order was `shipped`: units are open again, so
 * the order goes back to `processing`. Reached through {@link reopenForFulfillment} from `delivery`'s
 * lost-parcel act and its replacement reopening, inside their transactions; from any other status it
 * matches nothing.
 * @param orderId - the order the lost shipment belongs to
 * @param session - the act's transaction; this move commits with the loss or not at all
 * @param actor - the staff member who reported the loss, for the order's history
 * @returns the order as it now stands, or `null` if it was not `shipped`
 */
export const markReopened = (
    orderId: string,
    session?: ClientSession,
    actor?: string | null
): Promise<OrderDocument | null> => markSystemMove(orderId, 'reopen', session, actor);

/**
 * Report that a replacement under the legal guarantee is being sent: the returned units are open
 * again on a `delivered` order, so it goes back to `processing` and ships through the ordinary
 * door. Reached through {@link reopenForFulfillment} from `delivery`'s `reship.ts`, inside the
 * transaction of `returns`' receive; from any other status it matches nothing.
 * @param orderId - the order the replacement belongs to
 * @param session - the receipt's transaction; this move commits with it or not at all
 * @param actor - the staff member who received the goods, for the order's history
 * @returns the order as it now stands, or `null` if it was not `delivered`
 */
export const markReshipped = (
    orderId: string,
    session?: ClientSession,
    actor?: string | null
): Promise<OrderDocument | null> => markSystemMove(orderId, 'reship', session, actor);

/**
 * The timeline row a move into `delivered` leaves: when the withdrawal window closes rides on it,
 * since the buyer's own screen quotes that date.
 * @param withdrawUntil - the frozen deadline
 * @param actor - the person whose act delivered the order, if any
 */
const deliveredRow = (
    withdrawUntil: Date,
    actor: string | null | undefined
): TimelineEntryInput => ({
    type: 'delivered',
    actor,
    data: { withdrawUntil: withdrawUntil.toISOString() }
});

/**
 * Report that the last undelivered shipment arrived, with nothing left to ship. `delivery`'s
 * delivery act calls it inside its own transaction.
 *
 * The withdrawal period starts here, for goods (Consumer Rights Directive Art. 9(2)(b)(i), "the
 * last good"): `orders` cannot read `delivery`'s own timestamps, so the door hands over the
 * LATEST arrival, and the deadline is frozen with the status — the same "freeze the fact at the
 * moment it happens" rule `shippingCost` and `currency` follow. An order that was delivered
 * before (a replacement under the guarantee arriving) keeps its first withdrawal deadline and
 * only ever pushes the guarantee out.
 * @param orderId - the order the shipments belong to
 * @param deliveredAt - when the last shipment arrived, as `delivery` recorded it
 * @param session - the act's transaction
 * @param actor - the staff member who recorded the arrival, for the timeline
 * @returns the order as it now stands, or `null` if it was not awaiting arrival
 */
export const markDelivered = (
    orderId: string,
    deliveredAt: Date,
    session?: ClientSession,
    actor?: string | null
): Promise<OrderDocument | null> => {
    const { from, to } = ORDER_EVENTS.deliver;
    const clock: DeliveryClock = {
        withdrawUntil: withdrawUntilFrom(deliveredAt, withdrawalPeriodDays()),
        conformityUntil: conformityUntilFrom(deliveredAt)
    };
    return announceMove(
        session,
        withTimeline(
            (active) => orderRepository.markDelivered(orderId, from[0], clock, active),
            // The stored deadline, not `clock`'s: a replacement's arrival keeps the first one.
            (order) => [deliveredRow(order.withdrawUntil ?? clock.withdrawUntil, actor)]
        ),
        () => statusChangedEvent(orderId, from[0], to)
    );
};

/**
 * Report that the order became complete in one act: every unit is accounted for and every
 * shipment has arrived. Two acts do that — a digital fulfillment, and a remainder cancel that
 * lands after every shipment was delivered — and each makes both moves at once, in one write:
 * `processing -> shipped -> delivered` (a digital-only order has no `shipped` step, so it announces
 * the one `fulfillmentComplete` move).
 *
 * The clock starts at `at` for goods — the later of the last delivery and the cancellation, since
 * the order only became complete then — and at payment for digital content (Art. 9(2)(c)).
 * @param orderId - the order that became complete
 * @param at - the instant the order became complete
 * @param session - the act's transaction
 * @param actor - the staff member whose act completed it, for the timeline
 * @returns the order as it now stands, or `null` if it was not `processing`
 */
export const markFulfillmentComplete = (
    orderId: string,
    at: Date,
    session: ClientSession,
    actor?: string | null
): Promise<OrderDocument | null> =>
    orderRepository.findInSession(orderId, session).then((order) => {
        const { from } = ORDER_EVENTS.fulfillmentComplete;
        // The table's tuples are literal types; widened so `includes` accepts any status.
        if (!order || !(from as readonly OrderStatus[]).includes(order.status)) return null;

        const clock = deliveryClockFor(order, at, withdrawalPeriodDays());
        const events: readonly OrderEventName[] = isDigitalOnlyOrder(order.items)
            ? ['fulfillmentComplete']
            : ['ship', 'deliver'];
        return announceWithin(
            session,
            withTimeline(
                (active) => orderRepository.markDelivered(orderId, order.status, clock, active),
                (moved) => [
                    ...(events.includes('ship') ? [{ type: 'shipped' as const, actor }] : []),
                    deliveredRow(moved.withdrawUntil ?? clock.withdrawUntil, actor)
                ]
            ),
            () =>
                events.map((name) =>
                    statusChangedEvent(orderId, ORDER_EVENTS[name].from[0], ORDER_EVENTS[name].to)
                )
        );
    });

/**
 * Settle an order whose every parcel was lost and whose remainder was canceled and refunded:
 * nothing ever arrived, so it ends `canceled` with cause `lost` — not `delivered`, which would
 * start a withdrawal and a guarantee clock for goods the buyer never had.
 *
 * Not `cancel()`'s path: that one forces a refund, and the remainder cancel already made it,
 * so this writes `refund: false` itself. No clocks, no `shipped`/`delivered` rows, and the
 * `canceled` row is the system's (no account behind it). The stock is already back.
 * @param orderId - the order to settle
 * @param session - the act's transaction; the settlement commits with the cancel or not at all
 * @returns `null` if the order was not `processing`; else the order as it now stands plus
 *   `reportCanceled`, which the owner of the transaction calls AFTER its commit: the audit row and
 *   the analytics event, as the system actor, like every other cancel
 */
export const markUndeliverable = (
    orderId: string,
    session: ClientSession
): Promise<{ order: OrderDocument; reportCanceled: () => void } | null> =>
    announceWithin(
        session,
        withTimeline(
            (active) =>
                orderRepository.updateStatusIfIn(
                    orderId,
                    [...UNDELIVERABLE_EVENT.from],
                    UNDELIVERABLE_EVENT.to,
                    { session: active }
                ),
            () => [
                {
                    type: 'canceled',
                    data: { by: CANCEL_CAUSES.lost.by, cause: 'lost', refund: false }
                }
            ]
        ),
        () => ({
            name: ORDER_CANCELED,
            payload: { orderId, refund: false, cause: 'lost' },
            aggregateId: orderId
        })
    ).then((order) =>
        order
            ? {
                  order,
                  reportCanceled: () => {
                      void afterCancel(order, 'lost', false);
                  }
              }
            : null
    );

/** What {@link settleFulfillment} did: the post-commit callback, when the settlement canceled. */
export interface FulfillmentSettlement {
    /** Set when the order ended `canceled` (a lost parcel); the transaction's owner calls it AFTER the commit. */
    reportCanceled: (() => void) | undefined;
}

/**
 * Move the order's status when its stored fulfillment summary says it is due, and only then. The
 * summary is read inside the act's transaction, after `recordFulfillmentProgress` wrote it, so the
 * status and the summary it follows cannot disagree. `delivery` states the fact (the summary is
 * written); `orders` picks the edge, from {@link settlementFor}.
 *
 * Never called by the summary write itself: an admin override to `shipped` commits before its
 * sync runs, and settling from "units remain" there would undo it.
 * @param at - the instant the clock starts for a completed order: the last arrival, or the cancel
 * @param session - the act's transaction
 * @param actor - the staff member whose act this is, for the timeline; absent for the system
 * @returns what was done (nothing is also an answer), or `null` when a move was due and did not land
 *   (the order was not where the move needs it)
 */
export const settleFulfillment = (
    orderId: string,
    at: Date,
    session: ClientSession,
    actor?: string | null
): Promise<FulfillmentSettlement | null> =>
    orderRepository.findInSession(orderId, session).then((order) => {
        if (!order) return null;
        const move = settlementFor(order.status, order.fulfillment ?? NO_FULFILLMENT);
        const settled = { reportCanceled: undefined };
        if (!move) return settled;
        if (move === 'undeliverable')
            return markUndeliverable(orderId, session).then((result) =>
                result ? { reportCanceled: result.reportCanceled } : null
            );
        const moved =
            move === 'ship'
                ? markShipped(orderId, session, actor)
                : move === 'deliver'
                  ? markDelivered(orderId, at, session, actor)
                  : markFulfillmentComplete(orderId, at, session, actor);
        return moved.then((result) => (result ? settled : null));
    });

/**
 * Put the order back to being fulfilled, because units are open again: a `shipped` order (a lost
 * parcel) takes `reopen`, a `delivered` one (a replacement) takes `reship`, a `processing` one is
 * already there. Any other status cannot be sent to.
 * @param session - the caller's transaction; the move commits with it or not at all
 * @param actor - the staff member whose act this is, for the order's history
 * @returns `true` when the order is now `processing`, `null` when it could not be put there
 */
export const reopenForFulfillment = (
    orderId: string,
    session: ClientSession,
    actor?: string | null
): Promise<true | null> =>
    orderRepository.findInSession(orderId, session).then((order) => {
        if (order?.status === OrderStatus.processing) return true;
        if (order?.status !== OrderStatus.shipped && order?.status !== OrderStatus.delivered)
            return null;
        const move =
            order.status === OrderStatus.delivered
                ? markReshipped(orderId, session, actor)
                : markReopened(orderId, session, actor);
        return move.then((moved) => (moved ? true : null));
    });

/**
 * Report where an order's money stands once a refund exists. `payments`' own door for this — the
 * order cannot ask `payments`, so `payments` tells it, the same shape as {@link markShipped}. Only
 * the two refund states are reported: `unpaid` and `paid` are derived from `paidAt` on read.
 *
 * @param orderId - the order whose payment was refunded
 * @param paymentStatus - `partially_refunded` while some of the money is still with the shop,
 *   `refunded` once all of it went back; `undefined` clears the stamp, for a refund the provider
 *   took back when no other refund succeeded (the order reads `paid` again)
 * @param session - the refund settlement's transaction, so the stamp and the settlement commit or
 *   roll back together
 */
export const markPaymentStatus = (
    orderId: string,
    paymentStatus: StampedPaymentStatus | undefined,
    session?: ClientSession
): Promise<boolean> => orderRepository.setProjection(orderId, { paymentStatus }, session);

/**
 * Report that money landed on an order that could no longer take it (a payment that succeeded
 * after the cancel): from then on the order is never hard-deleted. `payments`' door for this.
 *
 * @param orderId - the order the money was recorded for
 * @param session - the settlement's transaction, so the stamp commits with the money
 */
export const markMoneyReceived = (orderId: string, session?: ClientSession): Promise<void> =>
    orderRepository.markMoneyReceived(orderId, session);

/**
 * Report where the order's returns stand. `returns`' own door for this. `undefined` clears it: no
 * return holds goods, which is the `none` a reader sees.
 *
 * @param orderId - the order the returns belong to
 * @param returnStatus - the state to show, or `undefined` for none
 */
export const markReturnStatus = (
    orderId: string,
    returnStatus: StampedReturnStatus | undefined
): Promise<boolean> => orderRepository.setProjection(orderId, { returnStatus });
