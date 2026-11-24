/**
 * @module
 * The one place an order document becomes the `Order` contract. `services/scope.ts`'s
 * `withActions` builds on this — resolving each line's live `current` picture and merging in what
 * this caller may do — but this is the one line that turns storage into wire.
 */

import type {
    ExportOrder,
    HeldAccount,
    Order,
    OrderActions,
    OrderListItem,
    OrderTimelineEntry,
    PurchaseHold,
    PurchaseHoldStanding
} from '@types';
import type { OrderDocument, OrderEventDocument } from './model';
import { TIMELINE_AUDIENCE, activeHoldOf, type PurchaseHoldFacts } from './domain';
import { decryptPii } from '@infrastructure/security/pii-encryption';
import { timelineNoteAad } from './pii';

/**
 * `.toJSON()`'s return type is the schema's own `Document['toJSON']` overload, not this module's
 * `Order` contract — the same reasoning `products/presenter.ts`'s `presentProduct` documents, one
 * cast narrowing what the compiler cannot see through on its own.
 * `toJSON` leaves no date or id object (`serialize.ts`); the contract tests check the rest.
 */
export const presentOrder = (document: OrderDocument): Order => document.toJSON() as Order;

/**
 * One row of the orders list: only what the table renders, so no address, email, line or note
 * leaves through a list. The full record is `GET /orders/{id}`, which is audited.
 *
 * @param order - the wire order the search produced
 * @param actions - what the requesting caller may do to it
 */
export const presentOrderListItem = (order: ExportOrder, actions: OrderActions): OrderListItem => ({
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    fulfillmentStatus: order.fulfillmentStatus,
    returnStatus: order.returnStatus,
    totalPrice: order.totalPrice,
    currency: order.currency,
    ...(order.paidAt === undefined ? {} : { paidAt: order.paidAt }),
    ...(order.createdAt === undefined ? {} : { createdAt: order.createdAt }),
    ...(order.deletedAt === undefined ? {} : { deletedAt: order.deletedAt }),
    actions
});

/**
 * The text of one stored row as a reader gets it: a staff note is ciphertext bound to its order,
 * every other type's text is stored as written.
 */
const textOf = (event: OrderEventDocument): string | undefined =>
    event.text && event.type === 'note_added'
        ? decryptPii(event.text, timelineNoteAad(String(event.orderId)), 'order timeline note')
        : event.text;

/**
 * One timeline row as the buyer or staff reads it. The buyer's view carries no `actor`: who at the
 * shop did something is the shop's business, and the row's own type says what happened. The row's
 * own `audience` is a fact of its type, whoever reads it.
 *
 * The one `as` of the timeline's read side: storage holds `type` and `data` apart. It is typed on
 * write via `appendTimeline` (one trusted writer), from a `TimelineEntryInput` that pairs each
 * type with its own `data`. The export builds on this, so neither reader casts again.
 *
 * @param event - the stored row
 * @param reader - `staff` sees the actor, `buyer` never does
 */
export const presentTimelineEntry = (
    event: OrderEventDocument,
    reader: 'buyer' | 'staff'
): OrderTimelineEntry => {
    const text = textOf(event);
    const entry = {
        id: String(event._id),
        at: event.at.toISOString(),
        type: event.type,
        audience: TIMELINE_AUDIENCE[event.type],
        ...(reader === 'staff' && event.actor ? { actor: event.actor } : {}),
        ...(text ? { text } : {}),
        data: event.data
    };
    return entry as OrderTimelineEntry;
};

/**
 * Present a page of an order's rows for one reader. The audience filter is the query's job
 * (`BUYER_VISIBLE_TYPES`), so a buyer's page and its count agree.
 *
 * @param events - the page's stored rows, already narrowed to what the reader may see
 * @param reader - who is reading
 */
export const presentTimeline = (
    events: readonly OrderEventDocument[],
    reader: 'buyer' | 'staff'
): OrderTimelineEntry[] => events.map((event) => presentTimelineEntry(event, reader));

/**
 * The hold in force as the contract states it, or nothing: an expired or lifted hold is left out,
 * and who set it never reaches the wire (the audit row names them).
 *
 * @param facts - the stored record, or nothing when the account has none
 * @param now - the instant to judge against
 */
export const presentPurchaseHold = (
    facts: PurchaseHoldFacts | null | undefined,
    now: Date
): PurchaseHold | undefined => {
    const hold = activeHoldOf(facts, now);
    return hold === undefined
        ? undefined
        : {
              until: hold.until.toISOString(),
              reason: hold.reason,
              ...(hold.note === undefined ? {} : { note: hold.note }),
              setAt: hold.setAt.toISOString()
          };
};

/**
 * What the shop holds about one account's checkout, for the data export: the hold in force and the
 * review flag.
 *
 * @param facts - the stored record
 * @param now - the instant to judge against
 */
export const presentPurchaseHoldStanding = (
    facts: PurchaseHoldFacts,
    now: Date
): PurchaseHoldStanding => {
    const hold = presentPurchaseHold(facts, now);
    return {
        ...(hold ? { hold } : {}),
        ...(facts.flaggedAt === undefined ? {} : { flaggedAt: facts.flaggedAt.toISOString() })
    };
};

/**
 * One account of the staff list, and what place and lift answer: who it is beside its standing.
 *
 * @param user - who it is
 * @param facts - the stored record; absent when the answer is "no hold, no flag" (a lift)
 * @param now - the instant to judge against
 */
export const presentHeldAccount = (
    user: { id: string; email: string; username: string },
    facts: PurchaseHoldFacts | null | undefined,
    now: Date
): HeldAccount => ({
    userId: user.id,
    email: user.email,
    username: user.username,
    ...presentPurchaseHoldStanding(facts ?? {}, now)
});
