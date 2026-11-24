/**
 * @module
 * The order Mongoose schema and the serialization transform that derives its wire-only totals.
 *
 * Snapshot: an order embeds the product SNAPSHOT it was bought against
 *           (`orderLineProductSchema`, no `ref`, and NOT `productSchema` — see the note there)
 *           rather than referencing the live catalogue row, since a later product edit must not
 *           rewrite purchase history. It is not just a copy of the product row: `title`/
 *           `description` are that product's text as resolved into the buyer's language at
 *           order-creation time, then frozen — each item carries the `locale` that resolution
 *           happened in, so a later read reproduces what was actually bought rather than
 *           re-resolving against whoever happens to be reading it. See `./services/snapshot`.
 * Totals:   `totalItems`, `totalQuantity` and `totalPrice` are never stored — `applyOrderTransform`
 *           derives them from `items` at the single serialization point every response passes
 *           through, letting the contract mark them required.
 *
 * @see docs/modules/orders.md#the-story
 */

import { model, Schema, Types } from 'mongoose';
import type { Document, Model } from 'mongoose';
import type { ProductSnapshot } from '@modules/products';
import { postalAddressPaths } from '@infrastructure/persistence/postal-address-paths';
import { revisionPlugin } from '@infrastructure/persistence/revision-plugin';
import { applySerialization } from '@infrastructure/persistence/serialize';
import { canonicalLocaleSetter } from '@infrastructure/i18n';
import { moneyPath, moneyPlugin } from '@infrastructure/persistence/money-field';
import type { OrderTimelineType } from './domain/timeline';
import { sumLineItems, orderTotal, type LineItem } from './domain/totals';
import { orderTaxBreakdown, type TaxableLineItem } from './domain/tax';
import { shopDayOf } from '@modules/shop';
import { decryptSerializedOrder } from './pii';
import { fulfillmentStatusOf, type FulfillmentSummary } from './domain/fulfillment';
import {
    paymentStatusOf,
    returnStatusOf,
    STAMPED_PAYMENT_STATUSES,
    STAMPED_RETURN_STATUSES,
    type StampedPaymentStatus,
    type StampedReturnStatus
} from './domain/projections';
import { OrderStatus, PaymentMethodId, PurchaseHoldReason, RateType } from '@types';
import type { Order } from '@types';

/**
 * `ProductSnapshot` minus `taxClass`, plus the resolved `taxRate`: an order line freezes the
 * RESOLVED rate, never the class it came from, so the class must not even be reachable to store here.
 *
 * `rateType` is NOT omitted — unlike `taxClass`, it has no resolved numeric form to stand in for
 * it, so it stays on `ProductSnapshot` and rides across untouched, the same as `sku`/`weight`.
 */
export type FrozenOrderLineProduct = Omit<ProductSnapshot, 'taxClass'> & {
    /** The decimal VAT rate this line was actually charged — see the schema field's own comment. */
    taxRate: number;
    /**
     * The line was sold before its release date, decided once at checkout from `releaseDate` (kept
     * on the snapshot as `ProductSnapshot` carries it). Stored rather than derived: the date
     * passing, or an admin moving it, must not change what this order bought.
     */
    preorder?: boolean;
};

/**
 * A single item stored inside an order document. Uses `ProductSnapshot` rather than OpenAPI's
 * `OrderItem`, since Mongoose embeds the product directly — and not `ProductDocument`, since
 * what's embedded is a subdocument with none of `Document`'s methods on it.
 *
 * `product.title`/`description` are not the catalogue's own words: they are that product's text
 * as RESOLVED into `locale` at order-creation time, then frozen. Reading them later must not
 * re-resolve against whatever locale is ambient at read time — that would let an old order's
 * copy drift into a language the buyer never saw.
 */
export interface OrderDocumentItem {
    /**
     * The product snapshot, embedded.
     *
     * Not a reference and never an `ObjectId`: `orderItemSchema` declares
     * `product: orderLineProductSchema` with no `ref`, so there is nothing for `populate()` to
     * resolve and the un-joined case cannot occur. An order must keep what was bought, not what
     * the catalogue says today — and not what the WAREHOUSE says today either, which is why the
     * embedded schema is its own, narrower than the catalogue's.
     */
    product: FrozenOrderLineProduct;
    quantity: number;
    /** How many of `quantity` were owed rather than on the shelf at checkout; absent for none. */
    backorderedQuantity?: number;
    /** When those owed units were promised, frozen with them; present exactly when they are. */
    promisedAt?: Date;
    /** Whether `promisedAt` was the product's own restock date, not the 30-day default. */
    promiseDated?: boolean;
    /**
     * The language `product.title`/`description` were resolved into, frozen alongside them —
     * see `resolveSnapshotProducts` in `./services/snapshot`. Lives on the item, not the product:
     * it describes the resolution of the whole line, not a property of the product itself.
     */
    locale: string;
}

/** An order as another module's list composes it: which order, and who it is for. */
export interface OrderReference {
    id: string;
    orderNumber: string;
    email: string;
}

/**
 * Order Document interface: overrides the generated `Order`'s `userId`/`items`/`status`, and
 * redeclares `deletedAt`/`payBy`/`paidAt` as `Date` (the contract types both as ISO strings).
 * `totalItems`, `totalQuantity` and `totalPrice` are omitted rather than inherited — required on
 * the wire but never persisted, so declaring them here would claim a stored field that doesn't
 * exist; `applyOrderTransform` derives all three at serialization time.
 */
export interface OrderDocument
    extends
        Omit<
            Order,
            | 'id'
            | 'userId'
            | 'status'
            | 'items'
            | 'totalItems'
            | 'totalQuantity'
            | 'totalPrice'
            | 'createdAt'
            | 'updatedAt'
            | 'deletedAt'
            | 'payBy'
            | 'paidAt'
            | 'withdrawUntil'
            | 'paymentStatus'
            | 'fulfillmentStatus'
            | 'returnStatus'
        >,
        Document {
    /**
     * Absent on an order with no account: a walk-in order staff placed for a buyer who has none,
     * or one whose account was erased. The invoice survives erasure (Art. 17(3)(b)/(e)); the
     * account it belonged to does not, and unlike every other document here that IS the dangling
     * foreign key, not a bug in it. See `piiClockStartedAt`.
     */
    userId?: Types.ObjectId;
    status: OrderStatus;
    notes?: string;
    items: OrderDocumentItem[];
    createdAt?: Date;
    updatedAt?: Date;
    /** When this order's stock hold ends — see the schema field's own comment. */
    payBy?: Date;
    /**
     * `{year}-{sequence}`, assigned once by `allocateOrderNumber` at order-creation time — never
     * recomputed, unlike the VAT figures. Not a tax invoice number: this order is a receipt, not
     * an invoice. Every write path sets it; a number minted later could not honestly claim the
     * order's actual place in the sequence.
     *
     * @see docs/modules/orders.md#the-invoice
     */
    orderNumber: string;
    /**
     * ISO-4217, frozen from `shopCurrency()` the moment `placeOrder` writes the row — never
     * re-read from config later, so a deployment's currency change cannot rewrite what an old
     * order actually charged.
     */
    currency: string;
    /**
     * The Terms version in force when the buyer placed this order at checkout, frozen from
     * `termsVersion()` like `currency`. Absent on a staff-placed order: no buyer accepted anything.
     * Evidence of which text applied (CRD Art. 6(9)) only with the operator's archive of each
     * version's text. Not personal data.
     */
    termsVersion?: string;
    /**
     * When erasure, inactivity minimisation or a walk-in order's creation started this order's PII
     * clock. Only its presence matters: `reap:orders` derives the due date from `paidAt`, `status`
     * and `conformityUntil` on every run.
     *
     * @see docs/understand/data-retention.md#orders-after-the-account
     */
    piiClockStartedAt?: Date;
    /**
     * The moment `services/status.ts#markPaid` moved this order to `paid` — written in the SAME
     * conditional write as the status move, by whichever caller wins that transition, never
     * recomputed afterwards. Published as `Order.paidAt`: the buyer's own fact, and the date the stats count a sale on.
     *
     * The proxy every cross-module read uses instead of asking `invoicing` whether an invoice
     * exists — `services/scope.ts#withActions`' `actions.invoice`, and `services/remove.ts#remove`'s
     * no-hard-delete-once-invoiced guard both read this rather than importing that module, keeping
     * `orders` free of a dependency on the module that depends on it. An invoice is issued at this
     * same instant (`invoicing`'s own `ORDER_STATUS_CHANGED` listener), so the two normally agree;
     * a listener failure is the one documented gap, the same policy `orderNumber` already accepts.
     * Absent on an order that has never reached `paid`.
     */
    paidAt?: Date;
    /**
     * The last instant a withdrawal is valid, frozen when its clock starts: delivery for goods,
     * `paidAt` for digital content (Art. 9(2)). Absent until then — the right already exists, the
     * window has no end yet — and never recomputed, so a config change cannot move a promise
     * already made. On the wire as `Order.withdrawUntil`.
     */
    withdrawUntil?: Date;
    /**
     * When money was recorded on an order that could no longer take it: a payment that succeeded
     * after the cancel, so `paidAt` stays unset while a succeeded Payment and its Refund exist.
     * Stamped by `payments` through `markMoneyReceived`. Keeps the order from being hard-deleted
     * out from under them. Internal: the wire never carries it.
     */
    moneyReceivedAt?: Date;
    /**
     * The last instant a defect or a wrong item can be reported: two calendar years from delivery,
     * the legal guarantee of conformity (Directive 2019/771 Art. 10). Frozen with `withdrawUntil`,
     * absent until delivery. Internal: `GET /returns/options` reads it as the reasons on offer.
     */
    conformityUntil?: Date;
    /**
     * When a repair under the guarantee pushed {@link conformityUntil} out by 12 months
     * (Directive 2024/1799). Present once, and the extension happens once. Internal: the wire never
     * carries it.
     */
    conformityExtendedAt?: Date;
    /**
     * The refund state of the money, stamped by `payments` through `services/status.ts`'s
     * `markPaymentStatus`. Absent until a refund exists — `paid`/`unpaid` are derived from `paidAt`
     * on read, so nothing here can disagree with it. The wire's `paymentStatus` is derived from this.
     */
    paymentStatus?: StampedPaymentStatus;
    /**
     * Where any return stands, stamped by `returns` through `markReturnStatus`. Absent while none
     * holds goods. The wire's `returnStatus` is derived from this.
     */
    returnStatus?: StampedReturnStatus;
    /**
     * Where the goods stand, as `delivery` last reported it — written only through
     * `services/fulfillment.ts`'s `recordFulfillmentProgress`, inside the transaction of the act
     * that changed it. Absent until the order's fulfillment orders exist. Internal: the wire's
     * `fulfillmentStatus` and `actions` are derived from it.
     */
    fulfillment?: FulfillmentSummary;
    deletedAt?: Date;
}

/**
 * Order Document model type.
 * Business logic lives in the service (`./services`); queries live in the repository
 * (`./repository`).
 */
export type OrderModel = Model<OrderDocument>;

/**
 * The embedded address both `shippingAddress` and `billingAddress` use — a frozen copy of a book
 * entry. `_id: false` because the shared `OrderAddress` contract schema is
 * `additionalProperties: false`.
 */
const orderAddressSchema = new Schema(postalAddressPaths, { _id: false });

/**
 * The billing address: the same six fields plus the buyer's VAT number, which an invoice prints.
 * Its own schema, so a shipping address cannot store one.
 */
const orderBillingAddressSchema = new Schema(
    { ...postalAddressPaths, vatNumber: { type: String } },
    { _id: false }
);

/**
 * Schema for the product snapshot embedded on an order line — `openapi.root.yaml`'s
 * `OrderLineProduct`, not `Product`.
 *
 * No shelf state: no `active`, `purchasable`, `allowBackorder` or `restockDate`. Deliberately its
 *              own schema rather than `productSchema` reused: they describe the product on the
 *              shelf right now, and an order line must not be ABLE to store them, not merely
 *              choose not to.
 * No picture:  no `imageUrl`/`thumbnailUrl` either — the picture is not a term of the sale, and
 *              freezing a url rather than the bytes never made it durable: the file it names can
 *              be replaced or unlinked at any time. `./current` resolves it LIVE instead, from
 *              the catalogue id this schema still carries.
 * Timestamps:  `{ timestamps: true }`, matching `productSchema` — a subdocument stamps its own
 *              `createdAt`/`updatedAt` on insert regardless of the parent's timestamps option,
 *              which is why `orders/factories.ts` carries the catalogue row's own dates in
 *              explicitly rather than leaving them to default.
 */
const orderLineProductSchema = new Schema(
    {
        title: { type: String, required: true },
        price: moneyPath({ required: true }),
        description: { type: String },
        categories: { type: [String] },
        tags: { type: [String] },
        requiresShipping: { type: Boolean },
        /** Art. 16 exclusion, frozen the same as every other line field — see `Product.noWithdrawal`. */
        noWithdrawal: { type: Boolean },
        /**
         * Frozen the same as every other line field — see `Product.sku`. No uniqueness
         * constraint here: the constraint is on the CATALOGUE, and a frozen copy is history.
         */
        sku: { type: String },
        /** Grams, frozen the same as every other line field — see `Product.weight`. */
        weight: { type: Number, min: 0 },
        /** The promised "ships from" date, frozen — see `Product.releaseDate`. */
        releaseDate: { type: Date },
        /** The line was a preorder when sold, frozen — decided once at checkout, never re-derived. */
        preorder: { type: Boolean },
        deletedAt: { type: Date },
        /**
         * The decimal rate this line was actually charged, resolved from the product's `taxClass`
         * at freeze time (`services/snapshot.ts`) — never the class itself, and never re-resolved
         * from the product's CURRENT class.
         */
        taxRate: { type: Number, required: true, min: 0, max: 1 },
        /**
         * WHY `taxRate` is 0, when it is — copied straight from `Product.rateType`, unlike
         * `taxClass` above it (resolved into `taxRate`, then discarded). There is no numeric rate
         * for `rateType` to resolve into, and an invoice needs the category (Z vs E) the order was
         * actually placed under — see `services/snapshot.ts#freezeOrderLines`.
         */
        rateType: { type: String, enum: Object.values(RateType) }
    },
    { timestamps: true }
);

/**
 * The embedded snapshot's own wire-shape transform — `_id` → `id`, `__v` dropped, nothing derived:
 * unlike `applyProductTransform`, there is no live currency or `actions` to stamp on a frozen line.
 */
const applyOrderLineProductTransform = applySerialization(orderLineProductSchema, {
    after: (serialized) => {
        /**
         * The frozen promise goes out as the shop's day, like the catalogue's `releaseDate`. Only a
         * `Date` is converted, so a snapshot that already went through here is left alone.
         */
        if (serialized.releaseDate instanceof Date)
            serialized.releaseDate = shopDayOf(serialized.releaseDate);
    }
});

/**
 * Schema for a single embedded order item.
 * `_id: false` — OpenAPI's OrderItem is `{product, quantity}` only
 * (`additionalProperties: false`), so items don't need their own id.
 */
const orderItemSchema = new Schema(
    {
        product: { type: orderLineProductSchema },
        quantity: {
            type: Number,
            required: true
        },
        /** Owed units and their promise, frozen with the line — see `OrderDocumentItem`. */
        backorderedQuantity: { type: Number, min: 1 },
        promisedAt: { type: Date },
        promiseDated: { type: Boolean },
        /**
         * The language `product.title`/`description` were resolved into when this line was
         * frozen — see `OrderDocumentItem.locale`.
         */
        locale: {
            type: String,
            required: true,
            set: canonicalLocaleSetter
        }
    },
    { _id: false }
);

/**
 * Mongoose schema for persisted order documents.
 */
export const orderSchema = new Schema<OrderDocument>(
    {
        /**
         * Not `required`, unlike everywhere else this repository stores a foreign key — erasure
         * unsets it deliberately, rather than deleting the invoice.
         */
        userId: {
            type: Schema.Types.ObjectId
        },
        email: {
            type: String,
            required: true,
            /**
             * Same casters as `users.email` — every stored row is consistently cased, whatever
             * casing the snapshot was taken with. Search is aggregation-based here (`repository.ts`
             * `search`), which does not cast `$match`, so its own `withNormalizedEmailFilter`
             * normalises the QUERY side to match.
             */
            lowercase: true,
            trim: true
        },
        items: [orderItemSchema],
        status: {
            type: String,
            enum: Object.values(OrderStatus),
            default: OrderStatus.pending
        },
        /** Stored encrypted (`./pii`), like both addresses below: never filter or sort on it. */
        notes: {
            type: String
        },
        /**
         * The shipping choice, frozen at checkout: the method's id and what it COST THEN, so a
         * later rate change can't re-price history. Both fields are absent together when no
         * method was chosen (free-above-threshold or a genuinely free method like `pickup` still
         * freezes `shippingMethod` — it is present, `shippingCost` is legitimately `0`; only "no
         * method at all" leaves both unset) — `orderTotal` already tolerates an absent value.
         */
        shippingMethod: {
            type: String
        },
        shippingCost: moneyPath({ nonNegative: true }),
        /**
         * The customer's checkout choice — a preference, not a lock: a card payment still
         * settles normally regardless of this value, and then rewrites it to `card`, so the
         * field ends up saying how the order was actually paid. Absent on order creation that
         * isn't a checkout.
         */
        paymentMethod: {
            type: String,
            enum: Object.values(PaymentMethodId)
        },
        /**
         * When this order's stock hold ends, stamped at checkout from the SAME duration handed
         * to `inventoryService.reserveForOrder` — the two must never disagree, which is why
         * neither is a second copy of the other's fallback. Absent once paid or canceled: the
         * hold is over either way.
         */
        payBy: {
            type: Date
        },
        /**
         * `{year}-{sequence}`, minted once by `allocateOrderNumber` (`./services/order-numbering`)
         * at order-creation time. Not a tax invoice number — this order is a receipt, not an
         * invoice. Required: every write path allocates one.
         *
         * @see docs/modules/orders.md#the-invoice
         */
        orderNumber: {
            type: String,
            required: true
        },
        /**
         * Stamped once, in the same conditional write that moves the order to `paid` — see the
         * interface field's own comment for what reads it.
         */
        paidAt: {
            type: Date
        },
        /** Frozen once, when the withdrawal clock starts; see the interface field. */
        withdrawUntil: {
            type: Date
        },
        /** Stamped by `payments` when money lands on an order that cannot take it. */
        moneyReceivedAt: {
            type: Date
        },
        /** Frozen beside `withdrawUntil` — see the interface field's own comment. */
        conformityUntil: {
            type: Date
        },
        /** Stamped by `returns` when a repair extends the guarantee — see the interface field. */
        conformityExtendedAt: {
            type: Date
        },
        /** Reported by `delivery`, never written by `orders` on its own. */
        fulfillment: {
            type: new Schema<FulfillmentSummary>(
                {
                    shipped: { type: Boolean, required: true },
                    remaining: { type: Number, required: true, min: 0 },
                    onHold: { type: Number, required: true, min: 0 },
                    awaitingStock: { type: Number, required: true, min: 0 },
                    undelivered: { type: Number, required: true, min: 0 },
                    lastDeliveredAt: { type: Date }
                },
                { _id: false }
            ),
            default: undefined
        },
        /** Stamped by the owning module, never by `orders` itself — see the interface fields. */
        paymentStatus: {
            type: String,
            enum: [...STAMPED_PAYMENT_STATUSES]
        },
        returnStatus: {
            type: String,
            enum: [...STAMPED_RETURN_STATUSES]
        },
        /**
         * ISO-4217, frozen from `shopCurrency()` at the same moment `orderNumber` is minted —
         * never re-read from config later, so a deployment's currency change cannot rewrite what
         * an old order actually charged.
         */
        currency: {
            type: String,
            required: true
        },
        /** Frozen at checkout from `termsVersion()`; absent on a staff-placed order. */
        termsVersion: {
            type: String
        },
        /**
         * The address the order ships to — a SNAPSHOT, exactly like the product snapshots in
         * `items`: an order keeps where it was going, not what the address book says today.
         * Present only when a line ships to an address: absent on an all-digital order, a pickup.
         * Every text field is stored encrypted (`./pii`).
         */
        shippingAddress: {
            type: orderAddressSchema
        },
        /**
         * Who the order is invoiced to — a snapshot like `shippingAddress`, and the one the invoice
         * reads (`invoicing/services/issue-invoice.ts`). Present on every order a checkout places;
         * absent on an admin-created order (no checkout).
         */
        billingAddress: {
            type: orderBillingAddressSchema
        },
        /**
         * Set when an order is soft-deleted. Orders carry no `active` flag, so unlike a product
         * this is the only fact that hides one: `callerScope` (`services/scope.ts`) requires its
         * absence for a non-admin, and an admin passes no scope at all, which is how a
         * soft-deleted order stays readable to them.
         */
        deletedAt: {
            type: Date
        },
        piiClockStartedAt: {
            type: Date
        }
    },
    {
        // Automatically manages createdAt and updatedAt timestamps
        timestamps: true
    }
);

/**
 * Money is stored as Decimal128 and a lean read hands decimal text back — see `@infrastructure/persistence/money-field`.
 */
orderSchema.plugin(moneyPlugin);

/**
 * The edit counter behind this resource's `ETag` and `If-Match` — see `@infrastructure/persistence/revision-plugin`.
 */
orderSchema.plugin(revisionPlugin);

/**
 * Indexes, declared on the schema so this is the one place deciding what's indexed. Names are
 * given rather than derived — Mongo identifies an index by name, so reusing a key under a new
 * name fails at startup instead of silently doing nothing; these are the names the databases
 * already carry.
 */
/**
 * A receipt number names one order: the invariant, and what makes the staff `orderNumber` filter an
 * index hit. Production builds it through `npm run db:sync` (autoIndex is off there).
 */
orderSchema.index({ orderNumber: 1 }, { name: 'orders_orderNumber', unique: true });
/* "My orders" lookups, newest first. */
orderSchema.index({ userId: 1, createdAt: -1 }, { name: 'orders_userId_createdAt' });
/* An order remembers the address it was placed from, which is how guests' orders are found. */
orderSchema.index({ email: 1 }, { name: 'orders_email' });
/* Non-admin reads exclude soft-deleted rows (`callerScope` in `services/scope.ts`). */
orderSchema.index({ userId: 1, deletedAt: 1 }, { name: 'orders_userId_deletedAt' });
/**
 * `reap:orders`'s own sweep — NOT a TTL index: the row must survive, only its PII
 * gets scrubbed, so nothing here may carry `expireAfterSeconds`.
 */
orderSchema.index({ piiClockStartedAt: 1 }, { name: 'orders_piiClockStartedAt', sparse: true });
/**
 * The Awaiting-transfer tab: pending orders, nearest `payBy` first.
 */
orderSchema.index({ status: 1, payBy: 1 }, { name: 'orders_status_payBy' });
/** The staff list's date ranges. */
orderSchema.index({ createdAt: 1 }, { name: 'orders_createdAt' });
orderSchema.index({ status: 1, createdAt: -1 }, { name: 'orders_status_createdAt' });
/**
 * The stats' `paidAt` window. `paidAt` is sparse: an unpaid order (most abandoned carts) never
 * carries it.
 */
orderSchema.index({ paidAt: 1 }, { name: 'orders_paidAt', sparse: true });

/**
 * Recursively normalizes each line's embedded product snapshot — `_id` → `id`, `__v` dropped.
 */
const applyOrderItems = (serialized: Record<string, unknown>) => {
    if (!Array.isArray(serialized.items)) return;

    for (const item of serialized.items as Record<string, unknown>[]) {
        // The owed units' promise goes out as the shop's day; the stored instant is untouched.
        if (item.promisedAt instanceof Date) item.promisedAt = shopDayOf(item.promisedAt);
        if (item.product && typeof item.product === 'object')
            applyOrderLineProductTransform(item.product as Record<string, unknown>);
    }
};

/**
 * Derives `totalItems`, `totalQuantity` and `totalPrice` from `items`, at the single
 * serialization point every response passes through, so list, both `getById` branches, create
 * and update all agree. (Name collision with `PaginationMeta.totalItems` — unrelated,
 * pre-existing.)
 */
const applyOrderTotals = (serialized: Record<string, unknown>, currency: string) => {
    const items = Array.isArray(serialized.items) ? (serialized.items as LineItem[]) : [];
    const { count, quantity } = sumLineItems(items, currency);

    serialized.totalItems = count;
    serialized.totalQuantity = quantity;
    /**
     * What the customer owes, from the one function that decides it — the same call the payment
     * intent and the confirmation email make, so the three cannot quote different numbers.
     */
    serialized.totalPrice = orderTotal({ items, shippingCost: serialized.shippingCost, currency });
};

/**
 * Derives each line's `taxAmount`/`netAmount`, the order's `netTotal`/`taxTotal`, shipping's own
 * `shippingNetAmount`/`shippingTaxAmount` split, and the per-rate `taxSummary` from the lines'
 * frozen `taxRate` — added onto the already-normalized items `applyOrderItems` produced.
 */
const applyOrderTax = (serialized: Record<string, unknown>, currency: string) => {
    const items = Array.isArray(serialized.items) ? serialized.items : [];
    /**
     * `orderTaxBreakdown` only reads `product.price`/`quantity`/`product.taxRate` — the same
     * narrowing `applyOrderTotals` above already relies on for `LineItem`.
     */
    const breakdown = orderTaxBreakdown({
        items: items as TaxableLineItem[],
        shippingCost: serialized.shippingCost,
        currency
    });

    /**
     * `items` is the serialized line list; one tax-breakdown line was computed per item above, so
     * the index lines up.
     */
    for (const [index, item] of (items as Record<string, unknown>[]).entries()) {
        item.taxAmount = breakdown.lines[index].taxAmount;
        item.netAmount = breakdown.lines[index].netAmount;
    }
    serialized.netTotal = breakdown.netTotal;
    serialized.taxTotal = breakdown.taxTotal;
    serialized.shippingNetAmount = breakdown.shippingNetAmount;
    serialized.shippingTaxAmount = breakdown.shippingTaxAmount;
    serialized.taxSummary = breakdown.taxSummary;
};

/**
 * The three statuses beside `status`, resolved from what is stored — and `fulfillment` stripped,
 * since this is its last reader. It is not in `omit` for that reason: `omit` runs before `after`.
 * `paidAt` stays on the wire: the `paid`/`unpaid` half of `paymentStatus` is derived from it, and it
 * is the buyer's own fact.
 * @param serialized - the order as it is being serialized
 */
const applyOrderProjections = (serialized: Record<string, unknown>) => {
    // The `as` casts below narrow `toJSON`'s untyped record: each field is the schema's own type.
    serialized.paymentStatus = paymentStatusOf(
        serialized.paymentStatus as StampedPaymentStatus | undefined,
        serialized.paidAt as Date | undefined
    );
    // A projection that never selected `status` reads as `pending`: no goods have moved.
    serialized.fulfillmentStatus = fulfillmentStatusOf(
        (serialized.status as OrderStatus | undefined) ?? OrderStatus.pending,
        serialized.fulfillment as FulfillmentSummary | undefined
    );
    delete serialized.fulfillment;
    serialized.returnStatus = returnStatusOf(
        // `returnStatus` is the stamp the order's own write path stored; it is read optionally.
        serialized.returnStatus as StampedReturnStatus | undefined
    );
};

/**
 * Normalizes a serialized order: the shared `_id` → `id` and `__v` removal, plus this
 * collection's own jobs — cleaning up the embedded items and deriving the totals. Exported so aggregate results (which bypass `toJSON`) can be mapped
 * through the same logic — see `normalize` in @infrastructure/persistence/create-repository.
 */
export const applyOrderTransform = applySerialization(orderSchema, {
    /**
     * `piiClockStartedAt` is the reaper's own bookkeeping, not part of the `Order` contract — same
     * reasoning as `users`' `pendingImageKey`/`inactivityWarnedAt`.
     */
    omit: ['piiClockStartedAt', 'conformityUntil', 'conformityExtendedAt', 'moneyReceivedAt'],
    after: (serialized) => {
        applyOrderItems(serialized);
        /**
         * `currency` is required on the schema, so a serialized order always carries it; the
         * serialized shape is loose, hence the narrowing.
         */
        const currency = serialized.currency as string;
        applyOrderTotals(serialized, currency);
        applyOrderTax(serialized, currency);
        applyOrderProjections(serialized);
        // Last: nothing above reads the addresses or the notes, so they stay ciphertext until here.
        decryptSerializedOrder(serialized);
    }
});

/**
 * Mongoose model for order CRUD operations.
 */
export const orderModel = model<OrderDocument, OrderModel>('Order', orderSchema);

/**
 * One document per calendar year, holding the running order-number sequence — `_id` IS the year,
 * so `repository.ts`'s atomic upsert addresses it directly, with no lookup first. Same convention
 * as `LeaseDocument` (`@infrastructure/persistence/lease`). Lives here, not in `services/`: this
 * module's one door for a persistence handle is `model.ts`/`repository.ts`, same as `orderModel`.
 */
export interface OrderNumberCounterDocument extends Document<number> {
    seq: number;
}

/** Mongoose model type for {@link OrderNumberCounterDocument}. */
export type OrderNumberCounterModel = Model<OrderNumberCounterDocument>;

/** Order-number counter schema — incremented atomically by `repository.ts`'s `incrementOrderNumberCounter`. */
const orderNumberCounterSchema = new Schema<OrderNumberCounterDocument, OrderNumberCounterModel>({
    _id: { type: Number },
    seq: { type: Number, required: true, default: 0 }
});

/** Order-number counter model. Collection name `ordernumbercounters`, Mongoose's default pluralization. */
export const orderNumberCounterModel = model<OrderNumberCounterDocument, OrderNumberCounterModel>(
    'OrderNumberCounter',
    orderNumberCounterSchema
);

/**
 * One row of an order's timeline. Append-only by design — see `./repository`'s
 * `orderEventRepository` for the sanctioned scrubs (an erased staff account, aged free text, a
 * deleted staff note, an erased order's text).
 */
export interface OrderEventDocument extends Document {
    /** The order it belongs to. */
    orderId: Types.ObjectId;
    /** When it happened. */
    at: Date;
    /** What happened; the audience of each type is `./domain/timeline`'s table. */
    type: OrderTimelineType;
    /**
     * The account that made the change, as `caller.id` gave it: a plain string, like the audit
     * log's, since an API-key caller or a fixture carries no ObjectId. Unset for the system, and
     * unset again when that account is erased.
     */
    actor?: string;
    /**
     * Free text `orders` owns: an override's reason (plain) or a staff note (`note_added`, stored
     * encrypted, see `./pii`). Unset on its own retention clock.
     */
    text?: string;
    /** Ids, codes and numbers the type needs to say; never another module's free text. */
    data: Record<string, unknown>;
}

/** Mongoose model type for {@link OrderEventDocument}. */
export type OrderEventModel = Model<OrderEventDocument>;

/** Timeline schema. No timestamps: `at` is the fact's own instant, and a row is never edited. */
const orderEventSchema = new Schema<OrderEventDocument, OrderEventModel>(
    {
        orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
        at: { type: Date, required: true },
        type: { type: String, required: true },
        actor: { type: String },
        text: { type: String },
        // `minimize: false` below keeps an empty `data` stored as `{}`, so a reader never meets a hole.
        data: { type: Schema.Types.Mixed, required: true, default: {} }
    },
    { minimize: false }
);

/* The one read: "what happened to THIS order, newest first", paged; `_id` closes the order. */
orderEventSchema.index({ orderId: 1, at: 1, _id: 1 }, { name: 'orderevents_orderId_at_id' });
/* The free-text reap's query: only rows still holding text, so the index stays as small as the text. */
orderEventSchema.index(
    { at: 1 },
    { name: 'orderevents_text_at', partialFilterExpression: { text: { $exists: true } } }
);
/* An erased staff account's rows. Sparse: most rows are the system's and carry no actor. */
orderEventSchema.index({ actor: 1 }, { name: 'orderevents_actor', sparse: true });

/** Normalizes a serialized row: `_id` → `id`, `__v` dropped. Owed to the repository factory's lean reads. */
export const applyOrderEventTransform = applySerialization(orderEventSchema);

/** Mongoose model for the timeline. Collection `orderevents`, Mongoose's default pluralization. */
export const orderEventModel = model<OrderEventDocument, OrderEventModel>(
    'OrderEvent',
    orderEventSchema
);

/**
 * What the shop holds about one account's checkout, one row per account (the unique `userId`): a
 * protective pause while `until` is in the future, the review flag, and the mark that restarts the
 * count of cancellations. A row can carry only a mark or only a flag. Read the pause through
 * `./domain/purchase-hold`, never `until` alone: an ended hold stays here until the nightly reap
 * reduces it.
 */
export interface PurchaseHoldDocument extends Document {
    /** The account the row is about. */
    userId: Types.ObjectId;
    /**
     * When checkout opens again. Always stored with the rest of the pause: for an automatic hold the
     * instant the counted cancellations fall back under the limit, for a manual one the date staff chose.
     */
    until?: Date;
    /** Who decided: the shop's own rule, or a person. Set and unset with `until`. */
    reason?: PurchaseHoldReason;
    /** Written for the buyer to read. Absent on an automatic hold. */
    note?: string;
    /** The staff account that set it; absent for the shop's own hold. Never in any output. */
    setBy?: string;
    /** When the pause was placed. Set and unset with `until`; it is also where counting restarts. */
    setAt?: Date;
    /**
     * When staff last lifted a hold: cancellations up to this instant are not counted again. With
     * `setAt` it is the "count from here" mark. Never on the wire.
     */
    resetAt?: Date;
    /**
     * When the shop's rule flagged the account for a person to look at: set with an automatic hold
     * or on its own (paid cancellations never pause), cleared only when staff set or lift a hold.
     */
    flaggedAt?: Date;
}

/** Mongoose model type for {@link PurchaseHoldDocument}. */
export type PurchaseHoldModel = Model<PurchaseHoldDocument>;

/** Purchase-hold schema. No timestamps: `setAt`, `resetAt` and `flaggedAt` are the facts' own instants. */
const purchaseHoldSchema = new Schema<PurchaseHoldDocument, PurchaseHoldModel>({
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    until: { type: Date },
    reason: { type: String, enum: Object.values(PurchaseHoldReason) },
    note: { type: String, maxlength: 500 },
    setBy: { type: String },
    setAt: { type: Date },
    resetAt: { type: Date },
    flaggedAt: { type: Date }
});

/* One row per account, and the one read: "what is this buyer's standing". Also what the claims upsert against. */
purchaseHoldSchema.index({ userId: 1 }, { unique: true, name: 'purchaseholds_userId' });
/* The staff list's two filters: a hold in force, and a flag nobody acted on. Sparse: most rows carry neither. */
purchaseHoldSchema.index({ until: 1 }, { name: 'purchaseholds_until', sparse: true });
purchaseHoldSchema.index({ flaggedAt: 1 }, { name: 'purchaseholds_flaggedAt', sparse: true });

/** Mongoose model for the holds. Collection `purchaseholds`, Mongoose's default pluralization. */
export const purchaseHoldModel = model<PurchaseHoldDocument, PurchaseHoldModel>(
    'PurchaseHold',
    purchaseHoldSchema
);
