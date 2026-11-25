/**
 * @module
 * Reading orders: search, the narrow id and export reads siblings ask for, one order by id, and the
 * two counters and lookups `payments` and checkout lean on. Writes live in `./crud` and `./remove`.
 */

import type { SearchOrdersRequest, Order, ExportOrder, CallerContext, AuthContext } from '@types';
import type { OrderDocument, OrderReference } from '../model';
import { emitAnalyticsEvent, buildAnalyticsBase } from '@infrastructure/observability/analytics';
import {
    readAll,
    MAX_CONFIGURED_PAGE_SIZE,
    type PaginatedMeta
} from '@infrastructure/persistence/search';
import { ordersAnalyticsEvents } from '../analytics';
import { decryptOrderAddress } from '../pii';
import { orderRepository } from '../repository';
import { resolveCurrentImages } from './current';
import { callerScope, ownerScope, ownLiveScope } from './scope';
import { buyerIdOf, fulfillmentStatusFilter } from '../domain';
import { parseOrderNumber } from './order-numbering';

/**
 * Rewrite the two filters that are not plain columns into conditions the repository understands,
 * and AND them into the scope; the rest of the search goes through unchanged.
 *
 * - `fulfillmentStatus` is derived on read, not stored: the filter is built from the same table
 *   that serializes the value, so it cannot disagree with it (or it is the one aggregate).
 * - `orderNumber` is canonicalised (`#2026-41` is `2026-000041`). One that is not a number at all
 *   finds nothing, an empty page rather than an error, as payments' `transferReference` does.
 *
 * @param request - the search as it arrived
 * @param scope - the caller's own scope
 * @returns the arguments for `orderRepository.search`
 */
export const withFulfillmentFilter = (
    request: SearchOrdersRequest,
    scope: Record<string, unknown> | undefined
): [SearchOrdersRequest, Record<string, unknown> | undefined] => {
    const { fulfillmentStatus, orderNumber, ...rest } = request;
    const canonical = orderNumber === undefined ? undefined : parseOrderNumber(orderNumber);
    const conditions = [
        ...(scope ? [scope] : []),
        ...(fulfillmentStatus ? [fulfillmentStatusFilter(fulfillmentStatus)] : []),
        // `$in: []` matches no row: the page for a quoted number that cannot be one.
        ...(orderNumber !== undefined && canonical === undefined ? [{ _id: { $in: [] } }] : [])
    ];
    return [
        canonical === undefined ? rest : { ...rest, orderNumber: canonical },
        conditions.length === 0
            ? undefined
            : conditions.length === 1
              ? conditions[0]
              : { $and: conditions }
    ];
};

/**
 * Search orders (DTO-friendly) — matches POST /orders/search in OpenAPI. `productId` filters
 * `items.product._id`, since product data is embedded rather than referenced.
 * @param scope - extra filters merged into the $match stage
 * @param context - for the `orders_viewed` emit; omit outside a `GET /orders` request
 */
export const search = (
    search: SearchOrdersRequest = {},
    scope?: Record<string, unknown>,
    context?: CallerContext
): Promise<{
    items: ExportOrder[];
    meta: PaginatedMeta;
}> =>
    orderRepository.search(...withFulfillmentFilter(search, scope)).then((result) =>
        // One batched `$in` for the whole page, however many orders it holds — see `./current`.
        resolveCurrentImages(result.items).then((items) => {
            if (context)
                emitAnalyticsEvent({
                    ...buildAnalyticsBase(context),
                    event: ordersAnalyticsEvents.ORDERS_VIEWED
                });
            return { items, meta: result.meta };
        })
    );

/**
 * Every order id matching `scope`, paged internally with `readAll` so an account with more orders
 * than one page still gets every id. `.search()`'s items are the wire shape (`Order`, carrying
 * `id`), not `OrderDocument`.
 * @param scope - which orders; the caller's own, live or not
 * @param deleted - whether soft-deleted rows are in play
 */
const orderIdsWhere = (
    scope: Record<string, unknown>,
    deleted: 'include' | 'exclude'
): Promise<string[]> =>
    readAll(
        (page) =>
            orderRepository
                .search({ page, pageSize: MAX_CONFIGURED_PAGE_SIZE, deleted }, scope)
                .then((result) => result.items),
        MAX_CONFIGURED_PAGE_SIZE
    ).then((orders) => orders.map((order) => order.id));

/**
 * Every order id belonging to `userId`, soft-deleted ones too — the narrow read a sibling module
 * needing only ids (not full order documents, and none of `search`'s image resolution or analytics
 * emit) asks for, for the account's own data (export, erasure, timeline).
 * @param userId - the account whose own orders these are
 */
export const ownOrderIds = (userId: string): Promise<string[]> =>
    orderIdsWhere(ownerScope(userId), 'include');

/**
 * The ids of `userId`'s orders that still exist: {@link ownOrderIds} without the soft-deleted
 * ones. What a buyer-facing list scopes itself by, since a deleted order is hidden from its buyer.
 * @param userId - the account whose own live orders these are
 */
export const ownLiveOrderIds = (userId: string): Promise<string[]> =>
    orderIdsWhere(ownLiveScope(userId), 'exclude');

/** What a board needs to name an order's buyer and when it was paid — nothing more. */
export interface OrderBrief {
    id: string;
    orderNumber: string;
    /** Absent on a walk-in order, and once the account was erased. */
    userId?: string;
    email: string;
    /** When the payment settled; absent for an order never paid. */
    paidAt?: Date;
}

/**
 * The narrow read an admin board makes about a page of orders: who bought and when it was paid, by
 * id, in one query however many orders the page holds. Not a view of the order — no lines, no
 * addresses — so a board never needs the rest of it.
 *
 * @param orderIds - the orders on the page
 * @returns a brief per order found, by id; an id that matches nothing is simply absent
 */
export const orderBriefsByIds = (orderIds: readonly string[]): Promise<Map<string, OrderBrief>> =>
    orderIds.length === 0
        ? Promise.resolve(new Map<string, OrderBrief>())
        : orderRepository.findByIds(orderIds).then(
              (orders) =>
                  new Map(
                      orders.map((order): [string, OrderBrief] => [
                          String(order._id),
                          {
                              id: String(order._id),
                              orderNumber: order.orderNumber,
                              email: order.email,
                              ...(buyerIdOf(order) ? { userId: buyerIdOf(order) } : {}),
                              ...(order.paidAt ? { paidAt: order.paidAt } : {})
                          }
                      ])
                  )
          );

/**
 * Every order this account placed, in wire shape — for the account's own data export. Goes
 * through {@link search} (not `orderRepository.search` directly, unlike {@link ownOrderIds}), so
 * each order's current-image resolution runs the same way a listing's would. No `context`, so the
 * `orders_viewed` analytics emit stays off — an export is not a view.
 *
 * @param userId - the caller's own id
 */
export const findOwnOrders = (userId: string): Promise<ExportOrder[]> =>
    readAll(
        (page) =>
            search(
                { page, pageSize: MAX_CONFIGURED_PAGE_SIZE, deleted: 'include' },
                ownerScope(userId)
            ).then((result) => result.items),
        MAX_CONFIGURED_PAGE_SIZE
    );

/**
 * Get a single order by ID, restricted to a caller's own rows when `scope` narrows it — always
 * the hydrated `OrderDocument`, whether or not `scope` is passed. Returns undefined if `id` is
 * falsy or if not found.
 * @param scope - optional extra filter (e.g. restrict to a specific userId)
 */
export const getById = (
    id: string | undefined,
    scope?: Record<string, unknown>
): Promise<OrderDocument | undefined> => {
    if (!id) return Promise.resolve(undefined);
    return orderRepository.findByIdScoped(id, scope);
};

/**
 * One order by id, as far as this caller may read it — {@link getById} behind {@link callerScope}.
 * A missing, malformed or someone else's order all answer `undefined`, so a controller turns the
 * three into the same 404.
 * @param id - the order
 * @param authContext - the caller, or `undefined` for no request behind this read
 */
export const getForCaller = (
    id: string | undefined,
    authContext: AuthContext | undefined
): Promise<OrderDocument | undefined> => getById(id, callerScope(authContext));

/**
 * The order's frozen billing address in plaintext, for the invoice issuer: a hydrated
 * {@link OrderDocument} holds the stored ciphertext, and only `toJSON` decrypts.
 * @param order - the order as {@link getById} hands it back
 * @returns the address, or `undefined` on an order that never had one
 */
export const billingAddressOf = (order: OrderDocument): Order['billingAddress'] =>
    order.billingAddress
        ? decryptOrderAddress(order.billingAddress, 'billingAddress', String(order._id))
        : undefined;

/**
 * The order's shipping address in plaintext, for `delivery`'s copy onto a shipment: a hydrated
 * {@link OrderDocument} holds the stored ciphertext, and only `toJSON` decrypts.
 * @param order - the order as {@link getById} or `readOrder` hands it back
 * @returns the address, or `undefined` on an order that ships nowhere (a pickup, a digital order)
 */
export const shippingAddressOf = (order: OrderDocument): Order['shippingAddress'] =>
    order.shippingAddress
        ? decryptOrderAddress(order.shippingAddress, 'shippingAddress', String(order._id))
        : undefined;

/**
 * The ids of the orders this account has open and unpaid right now, whatever the payment method —
 * what checkout's open-order cap counts, and what its refusal points the buyer at. Every one holds
 * stock (15 minutes by card, a week by bank transfer or a `processing` card), so a cap on them is
 * what stops one account taking the shelf.
 *
 * @param userId - the caller
 * @returns the order ids, unordered
 */
export const openUnpaidOrderIds = (userId: string): Promise<string[]> =>
    orderRepository.findOpenUnpaidIdsOf(userId);

/**
 * The number and email of each named order — what a list of something else (a payment, say) shows
 * beside its own columns. Narrower than {@link getById} on purpose: no lines, no addresses.
 *
 * @param ids - the orders wanted
 * @returns the references found, in no particular order
 */
export const findManyByIds = (ids: readonly string[]): Promise<OrderReference[]> =>
    ids.length === 0 ? Promise.resolve([]) : orderRepository.findManyReferences(ids);
