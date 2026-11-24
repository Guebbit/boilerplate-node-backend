/**
 * @module
 * Order factories that touch the test database — `toOrderItem`, `makeOrder`, `createOrder`. The
 * builder in `../factories.ts` takes a product snapshot as data because seeds build orders from
 * catalogue rows that were never persisted; this wrapper converts a real document instead. An
 * order item embeds a full snapshot, not a reference, so repricing a product later can't rewrite
 * what a customer was charged.
 */

import { OrderStatus } from '@types';
import type { AuthContext, OrderTimelineEntry } from '@types';
import { GetOrderTimeline200Response } from '@api/schemas.zod';
import { asAdmin } from '@tests/callers';
import { readTimeline } from '../services/timeline';
import type { OrderDocument, PurchaseHoldDocument } from '../model';
import type { UserDocument } from '@modules/users';
import { isPreorder, resolveTaxRate, type ProductDocument } from '@modules/products';
import { createUser } from '@modules/users/tests/factories';
import { createProduct } from '@modules/products/tests/factories';
import { orderRepository } from '../repository';
import { orderModel, purchaseHoldModel } from '../model';
import { toObjectId } from '@infrastructure/persistence/create-repository';
import {
    makeOrder as buildOrder,
    type OrderFixture,
    type OrderLineInput,
    type OrderOverrides
} from '../factories';

/** Everything about an order a test may set beyond who placed it and what is in it. */
type OrderExtras = Omit<OrderOverrides, 'userId' | 'email' | 'items'>;

/**
 * Convert a persisted product document into an order line ready to embed.
 * Copies the whole document, minus Mongo's `_id`/`__v`/`taxClass`, so a newly added column isn't
 * silently missed the way naming fields individually would. `toObject()` keeps `Date`s as `Date`s.
 * `taxClass` is replaced by the `taxRate` it resolves to, same as `freezeOrderLines` itself — an
 * order line freezes the RESOLVED rate, never the class it came from.
 *
 * @param locale - which locale the line claims its snapshot is resolved into; defaults (via
 *   `makeOrder`) to `getDefaultLocale()` when omitted, same as an untranslated order would freeze
 */
export const toOrderItem = (
    product: ProductDocument,
    quantity = 1,
    locale?: string
): OrderLineInput => {
    const { _id, __v, taxClass, ...snapshot } = product.toObject();
    return {
        product: {
            ...snapshot,
            id: String(_id),
            taxRate: resolveTaxRate(taxClass),
            // Frozen the way `freezeOrderLines` freezes it: decided now, from the date alone.
            ...(isPreorder({ releaseDate: product.releaseDate }, new Date())
                ? { preorder: true }
                : {})
        },
        quantity,
        locale
    };
};

/**
 * Build a valid order payload from a user and a list of order lines.
 * `extras` — shipping columns above all — passes through rather than defaulting, so a test can
 * tell "no method chosen" from "chose a free one"; a total that ignores shipping only shows on
 * an order that has some.
 */
export const makeOrder = (
    user: UserDocument,
    items: OrderLineInput[],
    extras: OrderExtras = {}
): OrderFixture =>
    buildOrder({
        userId: String(user._id),
        email: user.email,
        items,
        ...extras
    });

/**
 * The live repository object, for a sibling's `jest.spyOn` — a wrapper function copies the call,
 * not the binding, so it cannot intercept what this module's OWN code (`placeOrder`'s
 * rollback) reaches internally. Every other need below has a named, narrower helper instead;
 * reach for this one only when the assertion is "was this repository method called/failed", not
 * "what does the database now hold".
 */
export { orderRepository } from '../repository';

/** Insert an order into the test database and return the Mongoose document. */
export const createOrder = (
    user: UserDocument,
    items: OrderLineInput[],
    extras: OrderExtras = {}
): Promise<OrderDocument> => orderRepository.create(makeOrder(user, items, extras));

/**
 * A single-line order for a fresh user and product, forced straight to `status` — the fixture a
 * status-transition test starts from when only the order's current status matters, not who placed
 * it or what is in it.
 */
export const seedOrder = (status: OrderStatus): Promise<OrderDocument> =>
    Promise.all([createUser(), createProduct()]).then(([user, product]) =>
        createOrder(user, [toOrderItem(product, 1)], { status })
    );

/**
 * {@link seedOrder}'s digital twin: one line whose product needs no shipping, so the order is
 * digital-only and `fulfill` — not `ship` — is its door.
 *
 * @param status - where the order stands
 * @param paidAt - when it was paid, when the test depends on the withdrawal clock
 */
export const seedDigitalOrder = (status: OrderStatus, paidAt?: Date): Promise<OrderDocument> =>
    Promise.all([createUser(), createProduct({ requiresShipping: false })])
        .then(([user, product]) => createOrder(user, [toOrderItem(product, 1)], { status }))
        .then((order) =>
            paidAt
                ? orderModel
                      .findByIdAndUpdate(order._id, { paidAt }, { returnDocument: 'after' })
                      .exec()
                      .then((paid) => paid ?? order)
                : order
        );

/** The raw stored document, hydrated — a sibling's own assertion on persisted state. */
export const readOrder = (id: string): Promise<OrderDocument | null> =>
    orderRepository.findById(id);

/** The first order matching a raw filter — a sibling's own assertion, never through the service. */
export const findOrder = (where: Record<string, unknown>): Promise<OrderDocument | null> =>
    orderRepository.findOne(where);

/** How many orders match a raw filter — a sibling's own assertion. */
export const countOrders = (where: Record<string, unknown> = {}): Promise<number> =>
    orderRepository.count(where);

/**
 * Force an order straight to `status`, bypassing every lifecycle rule — the one door a test may
 * use to reach a state the real API could never produce, to prove some OTHER caller handles it
 * correctly (a payment attempt against an order that is no longer `pending`, for one). Never a
 * production door: `orderService` publishes no unconditional status writer — nothing outside
 * this module's own conditional moves may set a status with no rule behind it.
 */
export const forceOrderStatus = (orderId: string, status: string): Promise<OrderDocument | null> =>
    orderRepository.updateStatusIfIn(orderId, Object.values(OrderStatus), status);

/**
 * Detach an account and start its orders' PII clock at an EXPLICIT instant, so a sweep test can
 * place a fixture before or after its due date without waiting years.
 *
 * @param userId - the erased account's id
 * @param piiClockStartedAt - when the clock started
 */
export const detachOrderUserId = (userId: string, piiClockStartedAt: Date): Promise<number> =>
    orderModel
        .updateMany(
            { userId: toObjectId(userId) },
            { $unset: { userId: 1 }, $set: { piiClockStartedAt } },
            { timestamps: false }
        )
        .exec()
        .then(({ modifiedCount }) => modifiedCount);

/**
 * Stamp `paidAt` directly, bypassing the real `paid` transition (`orderRepository.markPaid`) that
 * would otherwise be the only writer — `paidAt` is internal-only (never on the wire, see
 * `model.ts`'s `omit`), so no `OrderOverrides` key reaches it. A retention test needs a fixture
 * that IS a paid order's own history without driving a whole checkout+payment flow to get one.
 *
 * @param orderId - the order to stamp
 * @param paidAt - when it was paid
 */
export const markOrderPaidAt = (orderId: string, paidAt: Date): Promise<OrderDocument | null> =>
    orderModel
        .findByIdAndUpdate(
            orderId,
            { $set: { paidAt } },
            { timestamps: false, returnDocument: 'after' }
        )
        .exec();

/**
 * Stamp `moneyReceivedAt` directly: money that reached an order which could no longer take it.
 * Like {@link markOrderPaidAt}, the field is not an `OrderOverrides` key, and a retention test
 * needs it without driving a whole settlement.
 *
 * @param orderId - the order to stamp
 * @param moneyReceivedAt - when the late money landed
 */
export const markOrderMoneyReceivedAt = (
    orderId: string,
    moneyReceivedAt: Date
): Promise<OrderDocument | null> =>
    orderModel
        .findByIdAndUpdate(
            orderId,
            { $set: { moneyReceivedAt } },
            { timestamps: false, returnDocument: 'after' }
        )
        .exec();

/**
 * Set an order's frozen guarantee deadline directly, the way {@link setWithdrawUntil} does for the
 * withdrawal one.
 * @param conformityUntil - the deadline to freeze; `undefined` clears it
 */
export const setConformityUntil = (
    orderId: string,
    conformityUntil: Date | undefined
): Promise<void> =>
    orderModel
        .updateOne(
            { _id: toObjectId(orderId) },
            conformityUntil ? { conformityUntil } : { $unset: { conformityUntil: 1 } }
        )
        .exec()
        .then(() => undefined);

/**
 * Set an order's frozen withdrawal deadline directly — the state `markDelivered` leaves it in,
 * for a test that needs the window open or closed without running a delivery.
 * @param withdrawUntil - the deadline to freeze; `undefined` clears it (the window has not started)
 */
export const setWithdrawUntil = (orderId: string, withdrawUntil: Date | undefined): Promise<void> =>
    orderModel
        .updateOne(
            { _id: toObjectId(orderId) },
            withdrawUntil ? { withdrawUntil } : { $unset: { withdrawUntil: 1 } }
        )
        .exec()
        .then(() => undefined);

/**
 * An order's timeline as `authContext` reads it, in story order (oldest first). The live read is a
 * newest-first page; this takes page 1 at the largest page size and reverses it, so a test reads a
 * short order's history top to bottom. The page is parsed through the contract's own response
 * schema, so every test that reads a timeline also proves what the writers stored is what the
 * contract says.
 *
 * @param authContext - the reader
 */
export const timelineAs = (
    orderId: string,
    authContext: AuthContext | undefined
): Promise<OrderTimelineEntry[]> =>
    readTimeline(orderId, authContext, { page: 1, pageSize: 100 }).then((page) =>
        GetOrderTimeline200Response.parse(page).items.toReversed()
    );

/**
 * An order's timeline as an administrator reads it: every row, actor and staff text included,
 * oldest first (see {@link timelineAs}).
 *
 * @param typePrefix - keeps only the types starting with it (`refund`, `return_`); every row when omitted
 */
export const timelineOf = (orderId: string, typePrefix = ''): Promise<OrderTimelineEntry[]> =>
    timelineAs(orderId, asAdmin()).then((rows) =>
        rows.filter(({ type }) => type.startsWith(typePrefix))
    );

/**
 * The last `status_overridden` row of an order's timeline, as an administrator reads it.
 *
 */
export const lastOverrideOf = (orderId: string): Promise<OrderTimelineEntry | undefined> =>
    timelineOf(orderId).then((rows) => rows.findLast(({ type }) => type === 'status_overridden'));

/** What a test may pin on an account's hold record: every stored field but the account itself. */
export type PurchaseHoldOverrides = Partial<
    Pick<
        PurchaseHoldDocument,
        'until' | 'reason' | 'note' | 'setBy' | 'setAt' | 'resetAt' | 'flaggedAt'
    >
>;

/**
 * Store an account's hold record as given: a pause, a review flag, the count's restart mark, or
 * any mix. The stored shape, not a service call, so a test can start from a state no door makes
 * (an ended hold the nightly sweep has not reduced yet, say).
 *
 * @param userId - the account the record is about
 * @param fields - the stored fields to set
 */
export const createPurchaseHold = (
    userId: string,
    fields: PurchaseHoldOverrides = {}
): Promise<PurchaseHoldDocument> =>
    purchaseHoldModel.create({ userId: toObjectId(userId), ...fields });
