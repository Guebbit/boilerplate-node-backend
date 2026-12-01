/**
 * @module
 * Order repository. Unlike the other collections, orders are read through the aggregation
 * framework: an order embeds a product snapshot, and filtering on `items.product._id` is a
 * pipeline concern. The repository factory still supplies plain CRUD; search is overridden
 * below.
 */

import {
    reencryptOf,
    type ReencryptSpec,
    type ReencryptReport
} from '@infrastructure/security/reencrypt';
import {
    orderModel,
    applyOrderTransform,
    orderNumberCounterModel,
    orderEventModel,
    applyOrderEventTransform,
    purchaseHoldModel
} from './model';
import type {
    OrderDocument,
    OrderEventDocument,
    OrderReference,
    PurchaseHoldDocument
} from './model';
import { paymentStatusFilter, returnStatusFilter, type OrderTimelineType } from './domain';
import type {
    DeliveryClock,
    FulfillmentSummary,
    StampedPaymentStatus,
    StampedReturnStatus
} from './domain';
import { Types } from 'mongoose';
import type { PipelineStage, QueryFilter, ClientSession } from 'mongoose';
import { incrementYearlyCounter } from '@infrastructure/persistence/yearly-counter';
import { encryptOrderPii } from './pii';
import { ANONYMIZED_EMAIL } from './domain/anonymization';
import { announceInTransaction } from '@kernel/outbox';
import { ORDER_REDACTED } from './events';
import { OrderStatus } from '@types';
import type { OrderPaymentStatus, OrderReturnStatus, PurchaseHoldReason } from '@types';
import type { Order, OrderAddress, OrderBillingAddress } from '@types';
import {
    createRepository,
    toObjectId,
    withScope,
    type AppendOnlyLedger,
    type Repository,
    type Wire
} from '@infrastructure/persistence/create-repository';
import {
    normalizePagination,
    buildPaginatedMeta,
    DEFAULT_SORT,
    sortCollation,
    sortOf,
    type SORT_COLLATION,
    type PaginatedMeta,
    type PaginationResult
} from '@infrastructure/persistence/search';
import { normalizeEmail } from '@infrastructure/persistence/normalize-email';
import { updateStatusIfIn as sharedUpdateStatusIfIn } from '@infrastructure/persistence/conditional-status';
import { setAndUnset } from '@infrastructure/persistence/changes';
import { checkedDelete, type DeleteOutcome } from '@infrastructure/persistence/versioning';
import { isDuplicateKey } from '@infrastructure/persistence/mongo-errors';

/**
 * What `sort` may order by: wire field → column. `totalPrice` is derived at serialisation, so it
 * is not a column and not sortable.
 */
const ORDER_SORTABLE = {
    createdAt: 'createdAt',
    status: 'status',
    email: 'email',
    payBy: 'payBy',
    paidAt: 'paidAt'
};

/** Plain CRUD from the repository factory; `search` below overrides its aggregation-free default. */
const base = createRepository<OrderDocument, Order>(orderModel, {
    transform: applyOrderTransform,
    searchable: {
        objectIds: {
            id: '_id',
            userId: 'userId',
            /**
             * Product data is embedded, not referenced — the snapshot's own `_id` is what
             * identifies which product an order line holds.
             */
            productId: 'items.product._id'
        },
        exact: {
            email: 'email',
            status: 'status',
            paymentMethod: 'paymentMethod',
            orderNumber: 'orderNumber'
        },
        softDelete: 'deletedAt',
        dateRanges: {
            createdAt: { min: 'createdFrom', max: 'createdTo' },
            paidAt: { min: 'paidFrom', max: 'paidTo' }
        },
        sortable: ORDER_SORTABLE
    }
});

/**
 * Insert an order with its addresses and notes encrypted. The one write path for a new order —
 * `placeOrder`, the admin create and every factory go through it, so no row reaches the collection
 * with plaintext PII.
 *
 * @param data - the order to write; its `_id` is assigned here when absent, since it is in the AAD
 * @param session - joins the insert to the caller's own transaction
 */
const create = (data: Partial<OrderDocument>, session?: ClientSession): Promise<OrderDocument> => {
    const _id = data._id ?? new Types.ObjectId();
    return base.create({ ...encryptOrderPii(data, _id), _id }, session);
};

/**
 * Run an aggregation pipeline against the Order collection.
 */
const aggregate = <T = OrderDocument>(
    pipeline: PipelineStage[],
    collation?: typeof SORT_COLLATION
): Promise<T[]> => {
    const run = orderModel.aggregate<T>(pipeline);
    // Aggregate#collation: string comparison rules for the `$sort` and the `$match`.
    return (collation ? run.collation(collation) : run).exec();
};

/**
 * The `email` filter, normalised the same way the schema casts the stored field — `$match`
 * does not cast the way `find()` does (see `search` below), so a differently-cased search would
 * otherwise silently match nothing.
 */
const withNormalizedEmailFilter = (filters: object): object => {
    const bag = filters as Record<string, unknown>;
    return typeof bag.email === 'string' ? { ...bag, email: normalizeEmail(bag.email) } : filters;
};

/**
 * The declared filters, plus the two derived statuses mapped back to the stored fields behind
 * them. `$and`, so the two cannot overwrite each other's `paymentStatus`/`paidAt` keys.
 *
 * @param filters - the validated filter bag
 */
const withProjectionFilters = (filters: object): Record<string, unknown> => {
    const bag = filters as { paymentStatus?: OrderPaymentStatus; returnStatus?: OrderReturnStatus };
    const derived = [
        ...(bag.paymentStatus ? [paymentStatusFilter(bag.paymentStatus)] : []),
        ...(bag.returnStatus ? [returnStatusFilter(bag.returnStatus)] : [])
    ];
    const declared = base.buildWhere(withNormalizedEmailFilter(filters));
    return derived.length > 0 ? { $and: [declared, ...derived] } : declared;
};

/**
 * Filter → count → page → normalize, over the aggregation framework. `$match` is built from the
 * same declared spec the other repositories use, so id coercion happens before the pipeline is
 * assembled — unlike `find()`, `$match` doesn't cast. `async` so `buildWhere`'s synchronous
 * throw on a malformed id becomes a rejection, not a thrown error that bypasses the caller's
 * `.catch()`.
 */
const search = async (
    filters: object = {},
    scope: Record<string, unknown>
): Promise<{ items: Order[]; meta: PaginatedMeta }> => {
    const pagination = normalizePagination(filters);
    /**
     * `withScope`, not a spread: the scope is the authorization boundary, and a spread lets a
     * client filter on the same key (`userId`) overwrite it — or the scope's `$or` overwrite the
     * filter's. Both must match.
     */
    const match = withScope(withProjectionFilters(filters), scope);

    /**
     * `DEFAULT_SORT`, not a bare `createdAt` — the count and the page below are two separate
     * `aggregate()` calls, so a tie between them puts one order on page 1 AND page 2 and skips
     * another. Orders arrive in bursts (a seed, a bulk import, two concurrent checkouts), which
     * makes ties the normal case rather than the edge one.
     */
    const chosen = sortOf(filters, ORDER_SORTABLE);
    const basePipeline: PipelineStage[] = [{ $match: match }, { $sort: chosen ?? DEFAULT_SORT }];
    const collation = sortCollation(orderModel.schema, chosen);

    return aggregate<{ totalItems?: number }>(
        [...basePipeline, { $count: 'totalItems' }],
        collation
    ).then((countResults) => {
        const totalItems = countResults.at(0)?.totalItems ?? 0;

        // Aggregate#collation via the options tail: the same rule for the count and the page.
        return aggregate(
            [...basePipeline, { $skip: pagination.skip }, { $limit: pagination.pageSize }],
            collation
        ).then((items) => ({
            items: base.normalize(items),
            meta: buildPaginatedMeta(pagination, totalItems)
        }));
    });
};

/**
 * How many orders a filter and a scope match — the count an export is refused on before it reads a
 * row. The same `$match` {@link search} builds, so the two can never disagree about "these orders".
 *
 * @param filters - the validated filter bag
 * @param scope - what the caller may read
 */
const countMatching = (
    filters: object = {},
    scope: Record<string, unknown> = {}
): Promise<number> =>
    aggregate<{ totalItems?: number }>(
        [{ $match: withScope(withProjectionFilters(filters), scope) }, { $count: 'totalItems' }],
        sortCollation(orderModel.schema, sortOf(filters, ORDER_SORTABLE))
    ).then((counted) => counted.at(0)?.totalItems ?? 0);

/**
 * Every order a filter and a scope match, in the list's own order, read through a cursor so a large
 * export holds one batch in memory rather than the lot. Each row is normalized exactly like a list
 * row, so the file and the page can never disagree about a figure.
 *
 * @param filters - the validated filter bag, `sort` included
 * @param scope - what the caller may read
 */
async function* streamMatching(
    filters: object = {},
    scope: Record<string, unknown> = {}
): AsyncGenerator<Order> {
    const chosen = sortOf(filters, ORDER_SORTABLE);
    const collation = sortCollation(orderModel.schema, chosen);
    const run = orderModel.aggregate<OrderDocument>([
        { $match: withScope(withProjectionFilters(filters), scope) },
        { $sort: chosen ?? DEFAULT_SORT }
    ]);
    /**
     * Aggregate#cursor: a server-side cursor; `batchSize` is how many documents each round trip
     * brings. https://mongoosejs.com/docs/api/aggregate.html#Aggregate.prototype.cursor()
     */
    const cursor = (collation ? run.collation(collation) : run).cursor({ batchSize: 500 });
    for await (const document of cursor) yield* base.normalize([document]);
}

/**
 * Fetch one order, restricted to a caller's own rows when `scope` narrows it — one query,
 * `findOne({ _id, ...scope })`, whether or not there's anything in `scope` to add: an empty
 * object is a no-op filter addition, so the unscoped (admin) and scoped (owner) calls run the
 * identical shape of query and always resolve the same hydrated Mongoose document. The scope
 * rides in the SAME query as the id — checking ownership after the read is how a scoped find
 * becomes an information leak. `async`, so a malformed `id`'s synchronous `toObjectId` throw
 * becomes a rejection rather than an exception that bypasses a caller's `.catch()`, the same
 * reasoning `search` above documents for `buildWhere`.
 */
const findByIdScoped = async (
    id: string,
    scope: Record<string, unknown> = {}
): Promise<OrderDocument | undefined> =>
    orderModel
        .findOne({ _id: toObjectId(id), ...scope })
        .exec()
        .then((order) => order ?? undefined);

/**
 * Restrict a query to one user's own orders.
 *
 * The `userId` on an order is an ObjectId, so the caller's id has to be coerced before it can
 * match — a raw string silently matches nothing inside a `$match`, which reads as "this user has
 * no orders" rather than as a mistake.
 */
const ownerScope = (userId: string): Record<string, unknown> => ({
    userId: toObjectId(userId)
});

/**
 * Move an order between statuses, but only from one of the expected ones — atomically. The
 * condition rides IN THE FILTER, not a preceding read: two requests racing an order (a customer
 * cancelling while admin marks it shipped) must not both read `pending` and both write. mongod
 * evaluates the filter while holding the document, so exactly one matches; the loser gets `null`
 * and a follow-up read only informs the error message. The scope composes the same way:
 * `callerScope` (`services/scope.ts`) rides in the same filter, so there's no window between an
 * ownership check and the write.
 *
 * @param options.scope - `callerScope`'s filter, when the caller is bound to its own orders
 * @param options.session - joins the write to the caller's transaction — a cancel moves the
 *   status, the hold and the stock together or not at all
 */
const updateStatusIfIn = (
    id: string,
    from: readonly string[],
    to: string,
    { scope, session }: { scope?: Record<string, unknown>; session?: ClientSession } = {}
): Promise<OrderDocument | null> =>
    sharedUpdateStatusIfIn(orderModel, { _id: toObjectId(id), ...scope }, from, to, { session });

/**
 * Move an order from `from` to `paid`, stamping `paidAt` in the SAME write — `paidAt` is a
 * `paid`-only fact, so it rides as the move's stamp. The conditional filter is what makes this
 * at-most-once, same reasoning as {@link updateStatusIfIn}'s own docblock: `paidAt` is stamped
 * exactly once, by whichever caller's write actually lands.
 * @param id - the order to move
 * @param from - the status this move must currently be in — see `domain/lifecycle.ts`'s
 *   `statusesLeadingTo`
 * @param paymentMethod - how it was actually paid, when that is a fact the order should keep
 *   (a card settling a bank-transfer order); absent leaves the checkout choice as it was
 * @param session - joins the write to the caller's transaction, so its outbox row rides with it
 * @returns the order as it now stands, or `null` if it was not in `from`
 */
const markPaid = (
    id: string,
    from: OrderStatus,
    paymentMethod?: 'card',
    session?: ClientSession
): Promise<OrderDocument | null> =>
    sharedUpdateStatusIfIn(orderModel, { _id: toObjectId(id) }, [from], OrderStatus.paid, {
        set: { paidAt: new Date(), ...(paymentMethod ? { paymentMethod } : {}) },
        session
    });

/**
 * Move an order to `delivered` and freeze its withdrawal deadline in the SAME write — the deadline
 * is a fact about the moment of delivery, so it lands with it or not at all, like `paidAt` does
 * with `paid`.
 * @param id - the order that arrived
 * @param from - the status this move must currently be in
 * @param clock - the withdrawal and guarantee deadlines to freeze with the move. `$min` / `$max`
 *   keep the earlier withdrawal deadline and the later guarantee one: a first delivery sets both,
 *   a replacement's arrival never restarts the withdrawal clock nor shortens the guarantee
 * @param session - joins the write to the caller's transaction, so its outbox row rides with it
 * @returns the order as it now stands, or `null` if it was not in `from`
 */
const markDelivered = (
    id: string,
    from: OrderStatus,
    clock: DeliveryClock,
    session?: ClientSession
): Promise<OrderDocument | null> =>
    orderModel
        .findOneAndUpdate(
            { _id: toObjectId(id), status: from },
            {
                $set: { status: OrderStatus.delivered },
                // On a field that does not exist yet both operators simply set it.
                $min: { withdrawUntil: clock.withdrawUntil },
                $max: { conformityUntil: clock.conformityUntil }
            },
            { returnDocument: 'after', session }
        )
        .exec();

/**
 * Push an order's guarantee out and mark that it was, in one conditional write: it lands only
 * while the order has not been extended yet and its deadline is still the one the caller read.
 * @param id - the order
 * @param observed - the `conformityUntil` the caller read
 * @param extended - the new deadline
 * @param session - joins the write to the caller's transaction
 * @returns whether this call extended it
 */
const extendConformity = (
    id: string,
    observed: Date,
    extended: Date,
    session: ClientSession
): Promise<boolean> =>
    orderModel
        .updateOne(
            {
                _id: toObjectId(id),
                conformityUntil: observed,
                conformityExtendedAt: { $exists: false }
            },
            { $set: { conformityUntil: extended, conformityExtendedAt: new Date() } },
            // No `updatedAt` bump: a report on the guarantee is not an edit of the order.
            { session, timestamps: false }
        )
        .exec()
        .then(({ modifiedCount }) => modifiedCount === 1);

/**
 * Replace where an order ships, encrypted under the order's own id like the address it replaces.
 * Conditional on the status the caller read and on units still remaining to send, so a
 * correction that lost a race against a dispatch writes nothing.
 * @param id - the order
 * @param observedStatus - the status the caller read; the write lands only while it still holds
 * @param address - the corrected address, in the clear
 * @param session - joins the write to the caller's transaction, so its timeline row rides with it
 * @returns the order as it now stands, or `null` if it moved or shipped in between
 */
const replaceShippingAddress = (
    id: string,
    observedStatus: OrderStatus,
    address: OrderAddress,
    session?: ClientSession
): Promise<OrderDocument | null> =>
    orderModel
        .findOneAndUpdate(
            {
                _id: toObjectId(id),
                status: observedStatus,
                /**
                 * Nothing has shipped, or units still remain to send: the same question as
                 * `canCorrectAddress`, so a dispatch that emptied the order in between wins.
                 */
                $or: [
                    { 'fulfillment.shipped': { $ne: true } },
                    { 'fulfillment.remaining': { $gt: 0 } }
                ]
            },
            {
                $set: {
                    shippingAddress: encryptOrderPii({ shippingAddress: address }, toObjectId(id))
                        .shippingAddress
                }
            },
            { returnDocument: 'after', session }
        )
        .exec();

/**
 * Replace who an order is invoiced to, encrypted under the order's own id. Refused for an
 * anonymised order, so a write never puts back what the retention sweep erased.
 * @param id - the order
 * @param address - the corrected address, in the clear
 * @param session - joins the write to the caller's transaction, so its timeline row and event ride with it
 * @returns the order as it now stands, or `null` if it was anonymised since the caller read it
 */
const replaceBillingAddress = (
    id: string,
    address: OrderBillingAddress,
    session?: ClientSession
): Promise<OrderDocument | null> =>
    orderModel
        .findOneAndUpdate(
            { _id: toObjectId(id), email: { $ne: ANONYMIZED_EMAIL } },
            {
                $set: {
                    billingAddress: encryptOrderPii({ billingAddress: address }, toObjectId(id))
                        .billingAddress
                }
            },
            { returnDocument: 'after', session }
        )
        .exec();

/**
 * Record that money landed on an order that could no longer take it, so the order is never
 * hard-deleted out from under the payment and refund that now point at it. Set once; a repeat
 * keeps the first instant.
 * @param id - the order
 * @param session - the settlement's transaction, so the stamp commits with the money
 */
const markMoneyReceived = (id: string, session?: ClientSession): Promise<void> =>
    orderModel
        .updateOne(
            { _id: toObjectId(id), moneyReceivedAt: { $exists: false } },
            { $set: { moneyReceivedAt: new Date() } },
            // No `updatedAt` bump: a report that money landed is not an edit of the order.
            { session, timestamps: false }
        )
        .exec()
        .then(() => undefined);

/**
 * Write one of the projections another module owns (`paymentStatus`, `returnStatus`). Unconditional
 * on purpose: a projection is a report of a fact the owner already decided, so a repeat writes the
 * same value, and `undefined` clears it — "no return holds goods" is the absence of the field.
 * @param id - the order
 * @param fields - the projection(s) to set; a key set to `undefined` is unset
 * @param session - the caller's transaction, when the stamp must commit or roll back with it
 * @returns whether an order was found
 */
const setProjection = (
    id: string,
    fields: {
        paymentStatus?: StampedPaymentStatus | undefined;
        returnStatus?: StampedReturnStatus | undefined;
    },
    session?: ClientSession
): Promise<boolean> => {
    // `in`, not a truthiness check: a key present as `undefined` means clear, absent means leave.
    const changes = Object.fromEntries(
        (['paymentStatus', 'returnStatus'] as const)
            .filter((key) => key in fields)
            .map((key) => [key, fields[key]])
    );

    return (
        orderModel
            // No `updatedAt` bump: a projection is another module's report, not an edit of the order.
            .updateOne({ _id: toObjectId(id) }, setAndUnset(changes), {
                session,
                timestamps: false
            })
            .exec()
            .then(({ matchedCount }) => matchedCount > 0)
    );
};

/**
 * Move an order to `to` only if it still stands at the status the caller read, so the timeline
 * row's `from` is always the stored pre-state. The override's timeline row is written by the
 * caller, in the same transaction.
 * @param id - the order to move
 * @param from - the status the caller read; the write lands only if the order is still there
 * @param to - the status being written
 * @param clock - the deadlines to freeze in the same write, for a move into `delivered`;
 *   absent for every other destination
 * @param session - joins the write to the caller's transaction, so its outbox row rides with it
 * @returns the order as it now stands, or `null` if `id`'s current status is no longer `from`
 */
const applyStatusOverride = (
    id: string,
    from: OrderStatus,
    to: OrderStatus,
    clock?: DeliveryClock,
    session?: ClientSession
): Promise<OrderDocument | null> =>
    sharedUpdateStatusIfIn(orderModel, { _id: toObjectId(id) }, [from], to, {
        set: { ...clock },
        session
    });

/**
 * One order read inside the caller's transaction — the act that reads an order and then writes
 * beside it must see the same snapshot its own writes land in.
 * @param id - the order
 * @param session - the caller's transaction
 */
const findInSession = (id: string, session: ClientSession): Promise<OrderDocument | null> =>
    orderModel.findById(toObjectId(id)).session(session).exec();

/**
 * Write the fulfillment summary `delivery` computed, but only while the order can still be
 * fulfilled: not `pending`, not `canceled`. `delivered` is allowed: an admin override forward to
 * `delivered` is brought in step by `delivery` AFTER the status landed. The condition rides in the filter, so a shipment
 * racing a cancel cannot both win — whichever write commits second matches nothing (or conflicts
 * and is retried against the other's result).
 * @param id - the order
 * @param summary - where the goods stand, recomputed in the caller's transaction
 * @param session - the act's transaction
 * @returns the order as it now stands, or `null` when it can no longer be fulfilled
 */
const writeFulfillment = (
    id: string,
    summary: FulfillmentSummary,
    session: ClientSession
): Promise<OrderDocument | null> =>
    orderModel
        .findOneAndUpdate(
            {
                _id: toObjectId(id),
                status: {
                    $in: [
                        OrderStatus.paid,
                        OrderStatus.processing,
                        OrderStatus.shipped,
                        OrderStatus.delivered
                    ]
                }
            },
            { $set: { fulfillment: summary } },
            /**
             * No `updatedAt` bump: delivery's shipment report is not an edit of the order. The
             * status step a first or last shipment causes is a separate write and still bumps.
             */
            { returnDocument: 'after', session, timestamps: false }
        )
        .exec();

/**
 * What a sibling that lists something else composes onto its rows: the order's number and email.
 * Lean and projected, so no line, address or note is read.
 *
 * @param ids - the orders wanted; unknown ids are simply absent from the answer
 * @returns one reference per order found
 */
const findManyReferences = (ids: readonly string[]): Promise<OrderReference[]> =>
    orderModel
        .find({ _id: { $in: ids.map((id) => toObjectId(id)) } }, { orderNumber: 1, email: 1 })
        .lean()
        .exec()
        .then((rows) =>
            rows.map((row) => ({
                id: String(row._id),
                orderNumber: row.orderNumber,
                email: row.email
            }))
        );

/**
 * The ids of this account's never-paid orders still open — `pending`, with no `paidAt`, whatever
 * the payment method (a card still `processing` counts). Two readers: checkout's open-order cap, and
 * an erasure, which has to cancel them, read BEFORE {@link detachUserId} unsets the `userId` that
 * finds them.
 *
 * @param userId - the account being checked or erased
 * @param session - the erasure's transaction, so the read sees what the detach will update
 * @returns the order ids
 */
const findOpenUnpaidIdsOf = (userId: string, session?: ClientSession): Promise<string[]> =>
    orderModel
        .find(
            {
                userId: toObjectId(userId),
                status: OrderStatus.pending,
                paidAt: { $exists: false }
            },
            { _id: 1 },
            session ? { session } : {}
        )
        .exec()
        .then((orders) => orders.map((order) => String(order._id)));

/**
 * The ids of every order this account has canceled, split by whether money ever reached it — the
 * narrow read the purchase-hold count starts from, followed by the timeline for when each was
 * canceled and why. A never-paid order carries no `paidAt`, and a cancel does not clear one.
 *
 * @param userId - the account
 * @returns the order ids: `unpaid` were never paid for, `paid` were
 */
const findCanceledIdsOf = (userId: string): Promise<{ paid: string[]; unpaid: string[] }> =>
    orderModel
        .find({ userId: toObjectId(userId), status: OrderStatus.canceled }, { _id: 1, paidAt: 1 })
        .exec()
        .then((orders) => ({
            paid: orders.filter((order) => order.paidAt).map((order) => String(order._id)),
            unpaid: orders.filter((order) => !order.paidAt).map((order) => String(order._id))
        }));

/**
 * The knobs of the claim window, in days.
 *
 * @see docs/understand/data-retention.md#orders-after-the-account
 */
export interface PiiClaimWindow {
    /** Days a delivered order keeps the buyer after its `conformityUntil`. */
    daysAfterGuarantee: number;
    /** Days a paid order that ended undelivered keeps the buyer: after `paidAt`, or `moneyReceivedAt` when no `paidAt`. */
    daysUndelivered: number;
}

/**
 * Which orders the sweep may scrub at `cutoff`: the clock has started AND the order is past its
 * claim window. Derived from the order's CURRENT fields on every run, so an order delivered after
 * its erasure follows `conformityUntil` instead of a date frozen earlier.
 *
 * | Order                                   | Due                                  |
 * | --------------------------------------- | ------------------------------------ |
 * | never paid, no money received, canceled | at once                              |
 * | never paid, still open                  | never (its cash is still to come)    |
 * | delivered (`conformityUntil` set)       | `conformityUntil` + guarantee days   |
 * | paid, `canceled` without delivery      | `paidAt` + undelivered days          |
 * | canceled, money landed late             | `moneyReceivedAt` + undelivered days |
 * | paid and still open                     | never (it is still to be fulfilled)  |
 *
 * @param cutoff - the sweep's instant
 * @param window - the two knobs
 * @returns a Mongo filter
 */
const piiDueFilter = (cutoff: Date, window: PiiClaimWindow): QueryFilter<OrderDocument> => ({
    /** The sparse index on the marker is what narrows the scan. */
    piiClockStartedAt: { $exists: true },
    $or: [
        // Never paid AND ended: a live walk-in order waiting for its cash holds a clock but is no one's to scrub yet.
        // Money that landed after the cancel (`moneyReceivedAt`) makes it a paid order for this purpose:
        // its buyer is kept for the refund to follow up, so it goes through the clocked branch below.
        {
            paidAt: { $exists: false },
            moneyReceivedAt: { $exists: false },
            status: OrderStatus.canceled
        },
        {
            conformityUntil: { $exists: true },
            // $dateAdd: https://www.mongodb.com/docs/manual/reference/operator/aggregation/dateAdd/
            $expr: {
                $lte: [
                    {
                        $dateAdd: {
                            startDate: '$conformityUntil',
                            unit: 'day',
                            amount: window.daysAfterGuarantee
                        }
                    },
                    cutoff
                ]
            }
        },
        {
            conformityUntil: { $exists: false },
            status: OrderStatus.canceled,
            // Keeps this branch from matching on a null date by itself (null sorts before every date).
            // An order with neither field is already due through the never-paid branch above.
            $or: [{ paidAt: { $exists: true } }, { moneyReceivedAt: { $exists: true } }],
            $expr: {
                $lte: [
                    {
                        $dateAdd: {
                            startDate: { $ifNull: ['$paidAt', '$moneyReceivedAt'] },
                            unit: 'day',
                            amount: window.daysUndelivered
                        }
                    },
                    cutoff
                ]
            }
        }
    ]
});

/**
 * Unset `userId` on every order this account placed, and start the PII clock on each for
 * `reap:orders` — `users`' `personalData.erase` hook. The order row is never touched otherwise:
 * it is the sale record, scrubbed only when {@link piiDueFilter} says its claim window is over.
 *
 * @param userId - the erased account's id
 * @param session - the erasure's transaction
 * @returns how many orders were detached
 */
const detachUserId = (userId: string, session?: ClientSession): Promise<number> =>
    orderModel
        .updateMany(
            { userId: toObjectId(userId) },
            { $unset: { userId: 1 }, $min: { piiClockStartedAt: new Date() } },
            // No `updatedAt` bump: this is bookkeeping, not an edit.
            { timestamps: false, ...(session ? { session } : {}) }
        )
        .exec()
        .then(({ modifiedCount }) => modifiedCount);

/**
 * Start the PII clock on every order an account placed, keeping its `userId` — `personalData.minimise`
 * for an inactive account. Orders already carrying a clock are left alone, so a rerun is a no-op.
 *
 * @param userId - the inactive account's id
 * @returns how many orders were stamped
 */
const startPiiClock = (userId: string): Promise<number> =>
    orderModel
        .updateMany(
            { userId: toObjectId(userId), piiClockStartedAt: { $exists: false } },
            { $set: { piiClockStartedAt: new Date() } },
            { timestamps: false }
        )
        .exec()
        .then(({ modifiedCount }) => modifiedCount);

/**
 * How many due orders one scrub transaction takes. Small enough that a backlog never becomes one
 * long transaction, big enough that the nightly run is a handful of round trips.
 */
const SCRUB_BATCH_SIZE = 500;

/**
 * One batch of {@link scrubDueForAnonymization}: inside one transaction, scrub the orders of `ids`
 * that are still due and write one `order.redacted` outbox row for each, so the webhook exists
 * exactly when the scrub does.
 *
 * The due filter is repeated on the write: an order another run already scrubbed (its
 * `piiClockStartedAt` is gone) is neither scrubbed nor announced a second time.
 *
 * @param ids - the due orders this batch read
 * @param cutoff - the sweep's cutoff
 * @param window - the claim-window knobs
 * @returns how many orders the batch scrubbed
 */
const scrubBatch = (ids: Types.ObjectId[], cutoff: Date, window: PiiClaimWindow): Promise<number> =>
    announceInTransaction(
        (session) =>
            orderModel
                .find({ _id: { $in: ids }, ...piiDueFilter(cutoff, window) }, { _id: 1 })
                .session(session)
                .lean()
                .exec()
                .then((due) =>
                    orderModel
                        .updateMany(
                            { _id: { $in: due.map(({ _id }) => _id) } },
                            {
                                $set: { email: ANONYMIZED_EMAIL },
                                $unset: {
                                    piiClockStartedAt: 1,
                                    notes: 1,
                                    shippingAddress: 1,
                                    billingAddress: 1
                                }
                            },
                            { session }
                        )
                        .exec()
                        // The same erasure takes every timeline row's free text (a staff note names the customer).
                        .then(() =>
                            orderEventModel
                                .updateMany(
                                    { orderId: { $in: due.map(({ _id }) => _id) } },
                                    { $unset: { text: 1 } },
                                    { session }
                                )
                                .exec()
                        )
                        .then(() => due.map(({ _id }) => String(_id)))
                ),
        (scrubbedIds) =>
            scrubbedIds.map((orderId) => ({
                name: ORDER_REDACTED,
                payload: { orderId },
                aggregateId: orderId
            }))
    ).then((scrubbedIds) => scrubbedIds.length);

/**
 * `reap:orders`'s sweep: every order {@link piiDueFilter} finds due loses its
 * remaining PII, in batches of {@link SCRUB_BATCH_SIZE}, each announced as `order.redacted`.
 *
 * Scrub:      both embedded addresses (country included: the invoice keeps the place of supply)
 *             and `notes` are UNSET; `email` is replaced, since the schema requires it.
 * Why unset:  `required` never fires on a bulk update, and a scrubbed row with no address reads
 *             as "none" rather than as a placeholder that looks real. City, zip and country go
 *             too, so no half-address is left to re-identify a buyer.
 * Invoices:   untouched. An invoice is the legal copy (a tax record), kept whole; its address is
 *             encrypted at rest like any other PII (GDPR Art. 32).
 * Versioned:  the scrub is an edit, so `updatedAt` moves (no `timestamps: false`) — an open edit
 *             form holding the old ETag is refused instead of putting the email back.
 * Idempotent: `piiClockStartedAt` is unset in the same write, so the sparse index it carries no
 *             longer holds the row and the next batch's `$lte` filter cannot match it again.
 * Announced:  one `order.redacted` outbox row per scrubbed order, in the batch's transaction.
 *
 * @param cutoff - the instant the claim windows are measured against
 * @param window - the claim-window knobs
 * @returns how many orders were scrubbed
 */
const scrubDueForAnonymization = async (cutoff: Date, window: PiiClaimWindow): Promise<number> => {
    let total = 0;
    for (;;) {
        // The next batch of what is still due; the previous one no longer matches.
        const due = await orderModel
            .find(piiDueFilter(cutoff, window), { _id: 1 })
            .limit(SCRUB_BATCH_SIZE)
            .lean()
            .exec();
        if (due.length === 0) return total;

        const scrubbed = await scrubBatch(
            due.map(({ _id }) => _id),
            cutoff,
            window
        );
        total += scrubbed;
        // A batch that scrubbed nothing was taken by a concurrent run; stop rather than spin.
        if (scrubbed === 0) return total;
    }
};

/**
 * The next order-number sequence for `year`: one atomic upsert, so two callers racing the same
 * year still get distinct, contiguous numbers. No session, because the number is a label and a
 * gap is acceptable — see `services/order-numbering.ts`.
 *
 * @param year - the shop-calendar year the sequence belongs to
 * @returns the sequence number just allocated (1 for the year's first order)
 */
const incrementOrderNumberCounter = (year: number): Promise<number> =>
    incrementYearlyCounter(orderNumberCounterModel, year);

/**
 * Permanently remove an order that is canceled, was never paid and holds no late money, as one
 * conditional write: the delete's own filter carries all three, so a settlement or a status move
 * that landed after the caller read the document stops it (Optimistic Offline Lock). Checked
 * against the request's `If-Match` like `deleteOne`.
 *
 * @param document - the order, as the caller read it
 * @returns `false` when nothing was removed: the order moved on meanwhile, or is already gone
 */
const deleteCanceledUnpaid = (document: OrderDocument): Promise<boolean> => {
    let deleted = false;

    return checkedDelete(document, () => {
        /**
         * Mongoose merges a document's `$where` into its delete filter. `null` matches a missing
         * field, so an order never paid (`paidAt`) and never handed late money
         * (`moneyReceivedAt`) matches. Cleared after, as `versioning.ts` does, so a second use of
         * the same object is not filtered on this one.
         * https://mongoosejs.com/docs/api/document.html#Document.prototype.$where
         */
        Object.assign(document, {
            $where: {
                ...(document.$where as object),
                status: OrderStatus.canceled,
                paidAt: null,
                moneyReceivedAt: null
            }
        });
        /**
         * Mongoose's `deleteOne()` on a document answers a thenable whose result is the driver's
         * delete outcome.
         */
        return (document.deleteOne() as Promise<DeleteOutcome>)
            .then((outcome) => {
                deleted = outcome.deletedCount > 0;
                return outcome;
            })
            .finally(() => {
                Reflect.deleteProperty(document, '$where');
            });
    }).then(() => deleted);
};

/**
 * `search` is narrower than the base signature (no caller-supplied sort — the pipeline fixes it),
 * so it is omitted from the base contract rather than intersected with it.
 *
 * The type is written out because Mongoose's generics are too large for TypeScript to serialize
 * an inferred one at an export boundary (TS7056).
 */
export const orderRepository: Omit<Repository<OrderDocument, Order>, 'search'> & {
    aggregate: <T = OrderDocument>(pipeline: PipelineStage[]) => Promise<T[]>;
    reencrypt: (spec: ReencryptSpec<OrderDocument>, dryRun?: boolean) => Promise<ReencryptReport>;
    search: (
        filters: object | undefined,
        scope: Record<string, unknown>
    ) => Promise<{ items: Order[]; meta: PaginatedMeta }>;
    countMatching: (filters?: object, scope?: Record<string, unknown>) => Promise<number>;
    streamMatching: (filters?: object, scope?: Record<string, unknown>) => AsyncGenerator<Order>;
    findByIdScoped: (
        id: string,
        scope?: Record<string, unknown>
    ) => Promise<OrderDocument | undefined>;
    deleteCanceledUnpaid: (document: OrderDocument) => Promise<boolean>;
    markMoneyReceived: (id: string, session?: ClientSession) => Promise<void>;
    ownerScope: (userId: string) => Record<string, unknown>;
    updateStatusIfIn: (
        id: string,
        from: readonly string[],
        to: string,
        options?: { scope?: Record<string, unknown>; session?: ClientSession }
    ) => Promise<OrderDocument | null>;
    markPaid: (
        id: string,
        from: OrderStatus,
        paymentMethod?: 'card',
        session?: ClientSession
    ) => Promise<OrderDocument | null>;
    setProjection: (
        id: string,
        fields: {
            paymentStatus?: StampedPaymentStatus | undefined;
            returnStatus?: StampedReturnStatus | undefined;
        },
        session?: ClientSession
    ) => Promise<boolean>;
    markDelivered: (
        id: string,
        from: OrderStatus,
        clock: DeliveryClock,
        session?: ClientSession
    ) => Promise<OrderDocument | null>;
    extendConformity: typeof extendConformity;
    replaceShippingAddress: typeof replaceShippingAddress;
    replaceBillingAddress: typeof replaceBillingAddress;
    applyStatusOverride: (
        id: string,
        from: OrderStatus,
        to: OrderStatus,
        clock?: DeliveryClock,
        session?: ClientSession
    ) => Promise<OrderDocument | null>;
    findInSession: (id: string, session: ClientSession) => Promise<OrderDocument | null>;
    writeFulfillment: (
        id: string,
        summary: FulfillmentSummary,
        session: ClientSession
    ) => Promise<OrderDocument | null>;
    findManyReferences: (ids: readonly string[]) => Promise<OrderReference[]>;
    findOpenUnpaidIdsOf: (userId: string, session?: ClientSession) => Promise<string[]>;
    findCanceledIdsOf: (userId: string) => Promise<{ paid: string[]; unpaid: string[] }>;
    detachUserId: (userId: string, session?: ClientSession) => Promise<number>;
    startPiiClock: (userId: string) => Promise<number>;
    scrubDueForAnonymization: (cutoff: Date, window: PiiClaimWindow) => Promise<number>;
    incrementOrderNumberCounter: (year: number) => Promise<number>;
} = {
    ...base,
    reencrypt: reencryptOf(orderModel),
    create,
    aggregate,
    search,
    countMatching,
    streamMatching,
    findByIdScoped,
    deleteCanceledUnpaid,
    markMoneyReceived,
    ownerScope,
    updateStatusIfIn,
    markPaid,
    markDelivered,
    extendConformity,
    replaceShippingAddress,
    replaceBillingAddress,
    setProjection,
    applyStatusOverride,
    findInSession,
    writeFulfillment,
    findManyReferences,
    findOpenUnpaidIdsOf,
    findCanceledIdsOf,
    detachUserId,
    startPiiClock,
    scrubDueForAnonymization,
    incrementOrderNumberCounter
};

/**
 * The timeline's ledger. {@link AppendOnlyLedger} for the writes the app makes in the course of
 * business; the removals below are the only edits a row ever sees, each for a reason the
 * law gives rather than the app:
 *
 * - `clearActor`: the staff account was erased.
 * - `scrubTextBefore`: the free text outlived its retention window; the row stays.
 * - `clearNoteText`: staff withdrew a wrong note (GDPR Art. 16 and 17); the row stays.
 * - `deleteByOrderId`: the order itself was hard-deleted, so there is nothing left to narrate.
 *
 * The order's own erasure (`scrubBatch`) unsets every row's text too, inside its transaction.
 */
export const orderEventRepository: AppendOnlyLedger<
    OrderEventDocument,
    Wire<OrderEventDocument>
> & {
    findPageByOrderId: (
        orderId: string,
        types: readonly OrderTimelineType[] | undefined,
        pagination: PaginationResult
    ) => Promise<{ rows: OrderEventDocument[]; totalItems: number }>;
    findByOrderIds: (orderIds: readonly string[]) => Promise<OrderEventDocument[]>;
    findBuyerCancelTimes: (
        orderIds: readonly string[],
        after: Date | undefined,
        countExpiredReservations: boolean
    ) => Promise<Date[]>;
    clearActor: (actor: string, session?: ClientSession) => Promise<number>;
    scrubTextBefore: (cutoff: Date) => Promise<number>;
    clearNoteText: (orderId: string, eventId: string) => Promise<OrderEventDocument | null>;
    deleteByOrderId: (orderId: string) => Promise<number>;
    reencrypt: (
        spec: ReencryptSpec<OrderEventDocument>,
        dryRun?: boolean
    ) => Promise<ReencryptReport>;
} = {
    ...createRepository<OrderEventDocument, Wire<OrderEventDocument>>(orderEventModel, {
        transform: applyOrderEventTransform
    }),

    /**
     * One page of an order's rows, newest first: a log, so the order is fixed. Ties on `at` end on
     * the id, descending, so rows written in one transaction keep a total order across pages.
     *
     * @param types - the only types to count and return, or `undefined` for every row
     * @param pagination - which page, from `normalizePagination`
     */
    findPageByOrderId: (orderId, types, pagination) => {
        const where: QueryFilter<OrderEventDocument> = {
            orderId: toObjectId(orderId),
            ...(types ? { type: { $in: [...types] } } : {})
        };
        return Promise.all([
            orderEventModel
                .find(where)
                .sort({ at: -1, _id: -1 })
                .skip(pagination.skip)
                .limit(pagination.pageSize)
                .exec(),
            orderEventModel.countDocuments(where).exec()
        ]).then(([rows, totalItems]) => ({ rows, totalItems }));
    },

    /**
     * Every row of several orders, grouped by order and oldest first within it — the data export's read.
     *
     * @param orderIds - the orders
     */
    findByOrderIds: (orderIds) =>
        orderEventModel
            .find({ orderId: { $in: orderIds.map((id) => toObjectId(id)) } })
            .sort({ orderId: 1, at: 1, _id: 1 })
            .exec(),

    /**
     * When each of these orders was canceled by the buyer, after `after` when given — the rows the
     * purchase hold counts. The buyer cancels through two doors that are one legal act: the cancel
     * button (`customer`) and a withdrawal through returns before dispatch (`withdrawal`). A cancel
     * by staff or by the system is a different `by`; the one system cause counted on request is a
     * reservation that ran out unpaid, which the row names in `data.cause` because `by: system` is
     * shared with an erasure and a payment mismatch.
     *
     * @param orderIds - the buyer's canceled orders
     * @param after - rows at or before this instant were already answered by an earlier hold or review
     * @param countExpiredReservations - whether an order whose reservation ran out counts too
     */
    findBuyerCancelTimes: (orderIds, after, countExpiredReservations) =>
        orderEventModel
            .find({
                orderId: { $in: orderIds.map((id) => toObjectId(id)) },
                type: 'canceled',
                $or: [
                    { 'data.by': { $in: ['customer', 'withdrawal'] } },
                    ...(countExpiredReservations ? [{ 'data.cause': 'reservation_expired' }] : [])
                ],
                ...(after ? { at: { $gt: after } } : {})
            })
            .select({ at: 1 })
            .exec()
            .then((rows) => rows.map((row) => row.at)),

    /**
     * Unset the `actor` on every row one account made.
     *
     * @param actor - the erased account's id
     * @param session - joins the clear to the erasure's transaction
     * @returns how many rows lost their actor
     */
    clearActor: (actor, session) =>
        orderEventModel
            .updateMany({ actor }, { $unset: { actor: 1 } }, { session })
            .exec()
            .then(({ modifiedCount }) => modifiedCount),

    /**
     * Unset the free text on rows older than `cutoff`. Only rows still holding text match, so a
     * repeat run touches nothing.
     *
     * @param cutoff - rows at or before this instant lose their text
     * @returns how many rows lost their text
     */
    scrubTextBefore: (cutoff) =>
        orderEventModel
            .updateMany({ text: { $exists: true }, at: { $lte: cutoff } }, { $unset: { text: 1 } })
            .exec()
            .then(({ modifiedCount }) => modifiedCount),

    /**
     * Unset the text of one staff note, in one conditional write, and hand back the row as it was
     * (so the caller can audit the text's LENGTH). Only a `note_added` row of THIS order that still
     * holds text matches, so an unknown id, another order's row, another type and a second delete
     * are all `null`.
     *
     * @param orderId - the order the note is on
     * @param eventId - the note's row id
     */
    clearNoteText: (orderId, eventId) =>
        orderEventModel
            .findOneAndUpdate(
                {
                    _id: toObjectId(eventId),
                    orderId: toObjectId(orderId),
                    type: 'note_added',
                    text: { $exists: true }
                },
                { $unset: { text: 1 } },
                // Answer the document as it was before the unset.
                { returnDocument: 'before' }
            )
            .exec(),

    /**
     * Remove every row of an order that no longer exists.
     *
     * @param orderId - the deleted order
     * @returns how many rows went
     */
    deleteByOrderId: (orderId) =>
        orderEventModel
            .deleteMany({ orderId: toObjectId(orderId) })
            .exec()
            .then(({ deletedCount }) => deletedCount),

    reencrypt: reencryptOf(orderEventModel)
};

/** What staff set when they place a hold: everything but `userId`, `resetAt` and `flaggedAt`. */
export interface StaffHoldFields {
    until: Date;
    note?: string;
    setBy?: string;
    setAt: Date;
}

/** The two filters of the staff list, each `true` or absent. */
export interface PurchaseHoldFilters {
    /** Only the accounts under a hold right now. */
    held?: true;
    /** Only the accounts flagged for review that nobody has acted on. */
    review?: true;
}

/**
 * Make sure the account's row exists, so the conditional writes below can be plain updates. An
 * upsert inside a transaction that loses the race to the unique `userId` is aborted by the server,
 * so the row is made first, outside any transaction; a duplicate key means someone else just made it.
 *
 * @param userId - the account
 */
const ensureRow = (userId: string): Promise<void> =>
    purchaseHoldModel
        .updateOne(
            { userId: toObjectId(userId) },
            { $setOnInsert: { userId: toObjectId(userId) } },
            // Mongoose: `upsert` inserts the row of an account that has none yet.
            { upsert: true }
        )
        .exec()
        .then(() => undefined)
        .catch((error: unknown) => {
            if (isDuplicateKey(error)) return;
            throw error;
        });

/** The fields one hold occupies, in the order a reduction or a lift unsets them. */
const HOLD_FIELDS = { until: 1, reason: 1, note: 1, setBy: 1, setAt: 1 } as const;

/**
 * The purchase holds: one row per account (`purchaseholds`, unique `userId`). Every write is one
 * conditional statement, because two cancellations racing to the limit must produce one hold, one
 * mail and one audit row, not two.
 */
export const purchaseHoldRepository: {
    findByUserId: (userId: string) => Promise<PurchaseHoldDocument | null>;
    findPage: (
        filters: PurchaseHoldFilters,
        now: Date,
        pagination: PaginationResult
    ) => Promise<{ rows: PurchaseHoldDocument[]; totalItems: number }>;
    claimHold: (
        userId: string,
        hold: { until: Date; reason: PurchaseHoldReason; setAt: Date },
        now: Date
    ) => Promise<boolean>;
    claimReview: (userId: string, now: Date, session?: ClientSession) => Promise<boolean>;
    placeStaffHold: (
        userId: string,
        hold: StaffHoldFields,
        session?: ClientSession
    ) => Promise<PurchaseHoldDocument | null>;
    lift: (
        userId: string,
        now: Date,
        session?: ClientSession
    ) => Promise<PurchaseHoldDocument | null>;
    reduceExpired: (now: Date) => Promise<number>;
    forgetSetter: (staffId: string, session: ClientSession) => Promise<void>;
    deleteByUserId: (userId: string, session: ClientSession) => Promise<void>;
} = {
    findByUserId: (userId) => purchaseHoldModel.findOne({ userId: toObjectId(userId) }).exec(),

    /**
     * One page of holds, the newest change first (the hold's own `setAt`, else the flag's). `held`
     * is a question about NOW (an expired hold is not a hold), so it compares `until` to `now`.
     *
     * @param filters - which of the two questions to ask
     * @param now - what "in force" is measured against
     * @param pagination - which page, from `normalizePagination`
     */
    findPage: (filters, now, pagination) => {
        const where: QueryFilter<PurchaseHoldDocument> = {
            ...(filters.held ? { until: { $gt: now } } : {}),
            ...(filters.review ? { flaggedAt: { $exists: true } } : {}),
            // A row that carries only the count's restart mark is nothing to show staff.
            ...(filters.held || filters.review
                ? {}
                : { $or: [{ until: { $exists: true } }, { flaggedAt: { $exists: true } }] })
        };
        return Promise.all([
            purchaseHoldModel
                .find(where)
                .sort({ setAt: -1, flaggedAt: -1, _id: -1 })
                .skip(pagination.skip)
                .limit(pagination.pageSize)
                .exec(),
            purchaseHoldModel.countDocuments(where).exec()
        ]).then(([rows, totalItems]) => ({ rows, totalItems }));
    },

    /**
     * Put the shop's own hold on an account, unless one is in force. One conditional update, so two
     * cancellations racing to the limit cannot both take it: the loser matches nothing. The review
     * flag rides in the same write: an automatic hold is also a case for a person to look at.
     *
     * @param userId - the account
     * @param hold - the hold to store; an old staff note and setter are cleared with it
     * @param now - what "in force" is measured against, and the flag's instant
     * @returns whether this call took the hold
     */
    claimHold: (userId, hold, now) =>
        ensureRow(userId)
            .then(() =>
                purchaseHoldModel
                    .updateOne(
                        {
                            userId: toObjectId(userId),
                            $or: [{ until: { $exists: false } }, { until: { $lte: now } }]
                        },
                        {
                            $set: { ...hold, flaggedAt: now },
                            $unset: { note: 1, setBy: 1 }
                        }
                    )
                    .exec()
            )
            .then(({ modifiedCount }) => modifiedCount > 0),

    /**
     * Flag an account for staff review without pausing it. One conditional update (only an account
     * not already flagged matches), so two paid cancellations racing to the limit flag it once and
     * only the winner mails staff and writes the audit row.
     *
     * @param userId - the account
     * @param now - the flag's instant
     * @param session - joins the caller's transaction, so the flag and its announcement commit together
     * @returns whether this call set the flag
     */
    claimReview: (userId, now, session) =>
        ensureRow(userId)
            .then(() =>
                purchaseHoldModel
                    .updateOne(
                        { userId: toObjectId(userId), flaggedAt: { $exists: false } },
                        { $set: { flaggedAt: now } },
                        session ? { session } : {}
                    )
                    .exec()
            )
            .then(({ modifiedCount }) => modifiedCount > 0),

    /**
     * Replace the account's hold with a staff one and clear the review flag, in one write (after making sure the row exists). Answers
     * the row as it was BEFORE, so the caller can tell whether a flag was acted on.
     *
     * @param userId - the account
     * @param hold - the end date, the buyer's note and who placed it
     * @param session - joins the caller's transaction
     */
    placeStaffHold: (userId, hold, session) =>
        ensureRow(userId).then(() =>
            purchaseHoldModel
                .findOneAndUpdate(
                    { userId: toObjectId(userId) },
                    {
                        $set: {
                            until: hold.until,
                            reason: 'staff',
                            setAt: hold.setAt,
                            ...(hold.note === undefined ? {} : { note: hold.note }),
                            ...(hold.setBy === undefined ? {} : { setBy: hold.setBy })
                        },
                        $unset: {
                            flaggedAt: 1,
                            ...(hold.note === undefined ? { note: 1 } : {}),
                            ...(hold.setBy === undefined ? { setBy: 1 } : {})
                        }
                    },
                    // `before`: the row as it was, to read the flag it carried.
                    { returnDocument: 'before', ...(session ? { session } : {}) }
                )
                .exec()
        ),

    /**
     * End the hold and clear the flag, restarting the count from `now`. Conditional: only a row with
     * a hold or a flag matches, so there is a clear answer for "nothing to lift". Answers the row as
     * it was BEFORE (whether the hold was in force, whether a flag was cleared).
     *
     * @param userId - the account
     * @param now - the count restarts from here
     * @param session - joins the caller's transaction
     * @returns the row before the lift, or `null` when there was nothing to clear
     */
    lift: (userId, now, session) =>
        purchaseHoldModel
            .findOneAndUpdate(
                {
                    userId: toObjectId(userId),
                    $or: [{ until: { $exists: true } }, { flaggedAt: { $exists: true } }]
                },
                { $set: { resetAt: now }, $unset: { ...HOLD_FIELDS, flaggedAt: 1 } },
                { returnDocument: 'before', ...(session ? { session } : {}) }
            )
            .exec(),

    /**
     * Reduce every expired hold to the mark that restarts the count of cancellations: the later of
     * the row's own mark and the hold's `setAt`, with the hold itself (its note, its staff id)
     * removed. Past its end a hold is personal data kept for nothing but that one date. One pipeline
     * update, so the mark is computed in the same write; nightly job only, a whole-collection
     * `updateMany` over the sparse `until` index.
     *
     * @param now - a hold ending at or before this instant is expired
     * @returns how many rows were reduced
     */
    reduceExpired: (now) =>
        purchaseHoldModel
            .updateMany(
                { until: { $lte: now } },
                [
                    {
                        /**
                         * https://www.mongodb.com/docs/manual/reference/operator/aggregation/max/
                         * `$max` skips a missing or null operand, so a row with no mark yet takes
                         * the hold's `setAt`.
                         */
                        $set: { resetAt: { $max: ['$resetAt', '$setAt'] } }
                    },
                    { $unset: Object.keys(HOLD_FIELDS) }
                ],
                /**
                 * `updatePipeline`: Mongoose refuses an array update without it
                 * (https://mongoosejs.com/docs/api/query.html#Query.prototype.setUpdate()).
                 */
                { updatePipeline: true }
            )
            .exec()
            .then(({ modifiedCount }) => modifiedCount),

    /**
     * Unset `setBy` on every hold one staff account placed: the hold stays in force, the person
     * goes. The audit row keeps who placed it, for as long as the trail is kept.
     *
     * @param staffId - the erased staff account's id
     * @param session - joins the clear to the erasure's transaction
     */
    forgetSetter: (staffId, session) =>
        purchaseHoldModel
            .updateMany({ setBy: staffId }, { $unset: { setBy: 1 } }, { session })
            .exec()
            .then(() => undefined),

    /**
     * Delete the account's own row: its erasure takes the pause, the flag and the mark with it.
     *
     * @param userId - the erased account
     * @param session - joins the delete to the erasure's transaction
     */
    deleteByUserId: (userId, session) =>
        purchaseHoldModel
            .deleteOne({ userId: toObjectId(userId) }, { session })
            .exec()
            .then(() => undefined)
};
