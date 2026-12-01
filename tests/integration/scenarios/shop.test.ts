/**
 * The `shop` scenario, BUILT for real: seeded, driven through the application's own checkout,
 * payment, shipping, refund and admin endpoints, then backdated. The same `buildScenario` that
 * `npm run demo` and `scenario:apply` call.
 *
 * Four claims nothing else makes (`CLAUDE.md`: a behaviour check belongs in `npm test`, not a
 * build step):
 *   1. every module's `scenario.shop` guarantee resolves to a subject and none is left over
 *      (`scenarios/check.ts`, both directions)
 *   2. each subject id names a row that really exists
 *   3. each row has the property its name claims, WHERE THE CONSUMER LOOKS: out of stock means
 *      `available === 0`, not merely `onHand === 0`
 *   4. a produced row, read back as `GET`/`POST` would serve it, is valid input to the contract's
 *      response schema for that entity
 *
 * No schema:  not every collection has one. `scenarios/locales.ts` publishes a STORED shape (no
 *             endpoint serves a raw locale entry; the tier-merge builds the response), and parsing
 *             it against an unrelated response schema would be a false guardrail.
 * Addresses:  the one STORED shape checked anyway: once its PII fields are decrypted as
 *             `addresses/repository.ts` does (`decryptAddressItem`; `applySerialization` alone
 *             never touches ciphertext), an entry serializes as the contract's `Address`.
 */

import { connect, disconnect } from '@tests/database';
import { emptyFileSandbox } from '@tests/file-sandbox';
import { createApp } from '../../../src/app';
import { buildScenario } from '@scenarios/index';
import { assertScenarioGuarantees } from '@scenarios/check';
import { productModel } from '@modules/products/model';
import { countersOf } from '@modules/products/tests/factories';
import { orderModel } from '@modules/orders/model';
import { orderService } from '@modules/orders';
import { asCustomer, callerContextAs } from '@tests/callers';
import { paymentModel } from '@modules/payments/model';
import { fulfillmentOrderModel, shipmentModel } from '@modules/delivery/model';
import { returnModel } from '@modules/returns/model';
import { userModel } from '@modules/users/model';
import { userService } from '@modules/users';
import { accessService } from '@modules/access';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { auditLogModel } from '@modules/audit-logs/model';
import { addressBookModel } from '@modules/addresses/model';
import { decryptAddressItem } from '@modules/addresses/pii';
import { reservationModel, stockLevelModel, stockMovementModel } from '@modules/inventory/model';
import { Types } from 'mongoose';
import { SEED_CUSTOMER_IDS } from '@scenarios/users';
import {
    SEED_ADMIN_ID,
    SEED_EDITOR_ID,
    SEED_MANAGER_ID,
    SEED_MODERATOR_ID,
    SEED_PENDING_EMAIL_ID,
    SEED_SECOND_USER_ID,
    SEED_PENDING_EMAIL_TARGET,
    SEED_SUPPORT_ID,
    SEED_IDS,
    SEED_TWO_FACTOR_BACKUP_CODES,
    SEED_USER_ID,
    seedCredentials
} from '@scenarios/accounts';
import { hashBackupCode } from '@modules/account/two-factor/backup-codes';
import {
    CreateProduct201Response,
    CreateOrder201Response,
    GetUserById200Response,
    ListAuditEntries200Response,
    ListAddresses200Response
} from '@api/schemas.zod';

/**
 * `connect`/`disconnect` rather than `setupTestDb()`, which is the only suite in the repo that
 * does: `setupTestDb` empties the database before every `it()`, and the database IS the subject
 * here. One build, read by every case below — rebuilding it twenty-two times would cost a quarter
 * of an hour and prove nothing a single build does not.
 */
beforeAll(connect);
// The build uploads a replacement product picture through the real route — the file is this test's to remove.
afterAll(() => disconnect().then(emptyFileSandbox));

/**
 * How long one build may take.
 *
 * Far above the suite default because this is the real thing: twelve password-hash logins and
 * several hundred HTTP round trips through the whole middleware stack. It runs ONCE — every case
 * below reads the database it left behind.
 */
const BUILD_TIMEOUT_MS = 300_000;

/**
 * What `res.json()` would actually send: a `Date` on a Mongoose document's `toJSON()` is still a
 * `Date` instance, not the ISO string the wire carries — Express's own `JSON.stringify` is what
 * makes that conversion for a real response, and this test never goes over HTTP to get it for
 * free. `ObjectId` gets the same treatment.
 */
// eslint-disable-next-line unicorn/prefer-structured-clone -- the JSON round-trip is the point: structuredClone would keep Date and ObjectId as live instances instead of converting them to the wire's strings
const wireShape = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** The subject map the build produced — guarantee name → row id. */
let subjects: Readonly<Record<string, string>>;

/** What a seeded product has available to buy, from its stock level. */
const availableOf = (subject: string) =>
    countersOf(subjects[subject]).then(({ available }) => available);

/** What a seeded product has held by open orders, from its stock level. */
const reservedOf = (subject: string) =>
    countersOf(subjects[subject]).then(({ reserved }) => reserved);

/**
 * `products.seed()` writes its rows' `translations` through the same write surface
 * `productService.create` does. `createApp()` below already registers every enabled
 * module — including `products`' own `translatables` declaration — so nothing here builds that
 * lookup by hand.
 */
const { app } = createApp();

beforeAll(async () => {
    subjects = await buildScenario('shop', app);
}, BUILD_TIMEOUT_MS);

describe("the shop scenario's guarantees", () => {
    it('offers exactly the subjects every module declares, and no others', () => {
        expect(() => assertScenarioGuarantees('shop', subjects)).not.toThrow();
    });
});

describe('each subject names a row that really has the property', () => {
    it('product.softDeleted is hidden by a deletion date', async () => {
        const product = await productModel.findById(subjects['product.softDeleted']).exec();
        expect(product?.deletedAt).toBeInstanceOf(Date);
    });

    it('product.inactive is unpublished rather than deleted', async () => {
        const product = await productModel.findById(subjects['product.inactive']).exec();
        expect(product?.active).toBe(false);
        expect(product?.deletedAt).toBeUndefined();
    });

    it('product.offSale is listed and stocked, but not for sale', async () => {
        const product = await productModel.findById(subjects['product.offSale']).exec();
        expect(product?.purchasable).toBe(false);
        expect(product?.active).toBe(true);
        expect(product?.deletedAt).toBeUndefined();
    });

    it('product.outOfStock is unbuyable where the storefront looks, and still listed', async () => {
        const product = await productModel.findById(subjects['product.outOfStock']).exec();
        expect(product).not.toBeNull();

        /**
         * `available`, not `onHand`: the storefront's badge reads the derived counter, which a row
         * held entirely in reservations would also be zero on. Read off the stock level, where
         * the counters live.
         */
        expect(await availableOf('product.outOfStock')).toBe(0);
        // Public: an out-of-stock row nobody can reach demonstrates no badge at all.
        expect(product?.active).toBe(true);
        expect(product?.deletedAt).toBeUndefined();
    });

    it('product.barebones carries only what the schema requires', async () => {
        const product = await productModel.findById(subjects['product.barebones']).exec();
        expect(product?.description).toBeUndefined();
    });

    it('product.inStock is buyable once the flows have finished shopping', async () => {
        const product = await productModel.findById(subjects['product.inStock']).exec();
        expect(await availableOf('product.inStock')).toBeGreaterThan(0);
        expect(product?.active).toBe(true);
    });

    it('product.rich populates every optional field a detail page renders', async () => {
        const product = await productModel.findById(subjects['product.rich']).exec();
        expect(await availableOf('product.rich')).toBeGreaterThan(0);
        expect(product?.description).toBeTruthy();
        expect(product?.categories?.length).toBeGreaterThan(0);
        expect(product?.tags?.length).toBeGreaterThan(0);
        expect(product?.imageUrl).toBeTruthy();
    });

    it('product.digital needs no shipping method — E16 has something real to check against', async () => {
        const product = await productModel.findById(subjects['product.digital']).exec();
        expect(product?.requiresShipping).toBe(false);
        expect(await availableOf('product.digital')).toBeGreaterThan(0);
        expect(product?.active).toBe(true);
    });

    it('product.lowStock has exactly one unit free and nothing held against it', async () => {
        const product = await productModel.findById(subjects['product.lowStock']).exec();
        expect(await availableOf('product.lowStock')).toBe(1);
        // No seeded order holds it: the one unit is the test's to take.
        expect(await reservedOf('product.lowStock')).toBe(0);
        expect(product?.active).toBe(true);
    });

    it('product.noWithdrawal is physical, in stock and flagged as carrying no right of withdrawal', async () => {
        const product = await productModel.findById(subjects['product.noWithdrawal']).exec();
        expect(product?.noWithdrawal).toBe(true);
        expect(product?.requiresShipping).not.toBe(false);
        expect(await availableOf('product.noWithdrawal')).toBeGreaterThan(0);
        expect(product?.active).toBe(true);
    });

    it('product.heavy outweighs express and fits standard, and is in stock', async () => {
        const product = await productModel.findById(subjects['product.heavy']).exec();
        // `SHIPPING_METHODS`: express tops out at 5000 g, standard at 30000 g.
        expect(product?.weight).toBeGreaterThan(5000);
        expect(product?.weight).toBeLessThanOrEqual(30_000);
        expect(await availableOf('product.heavy')).toBeGreaterThan(0);
        expect(product?.active).toBe(true);
    });

    it('the catalogue carries the VAT and shipping data the journeys need', async () => {
        const reduced = await productModel.countDocuments({ taxClass: 'reduced' }).exec();
        const zeroRated = await productModel
            .countDocuments({ taxClass: 'zero', rateType: 'zero_rated' })
            .exec();
        const exempt = await productModel
            .countDocuments({ taxClass: 'zero', rateType: 'exempt' })
            .exec();
        const weighed = await productModel.countDocuments({ weight: { $gt: 0 } }).exec();
        const digital = await productModel
            .countDocuments({ requiresShipping: false, deletedAt: { $exists: false } })
            .exec();

        expect(reduced).toBeGreaterThan(0);
        expect(zeroRated).toBeGreaterThan(0);
        expect(exempt).toBeGreaterThan(0);
        expect(weighed).toBeGreaterThan(100);
        // The hand-written course plus the two downloadable guides.
        expect(digital).toBeGreaterThanOrEqual(3);
    });

    it('each persona account is in the state its name promises', async () => {
        const unverified = await userModel.findOne({ email: seedCredentials.unverified.email });
        expect(unverified?.verifiedAt).toBeFalsy();

        const banned = await userModel.findOne({ email: seedCredentials.banned.email });
        expect(banned?.active).toBe(false);

        const pending = await userModel
            .findOne({ email: seedCredentials.pendingEmail.email })
            .select('+pendingEmail');
        expect(pending?.pendingEmail).toBe(SEED_PENDING_EMAIL_TARGET);
        expect(pending?.email).toBe(seedCredentials.pendingEmail.email);
    });

    it('no authenticator code is left spent', async () => {
        // A restore replays the copy: a spent step in it would refuse the next admin login in that step.
        const spent = await userModel.find({ 'twoFactorMethods.lastUsedStep': { $exists: true } });
        expect(spent).toHaveLength(0);

        // The mark went, the method stayed: otherwise the first half passes on a row that lost its 2FA.
        const admin = await userModel
            .findOne({ email: seedCredentials.admin.email })
            .select('+twoFactorMethods');
        const totp = admin?.twoFactorMethods.find(({ method }) => method === 'totp');
        expect(totp?.secret).toBeTruthy();
    });

    it('the staff accounts are active, verified logins', async () => {
        for (const staff of ['manager', 'warehouse', 'support', 'operator'] as const) {
            const user = await userModel.findOne({ email: seedCredentials[staff].email });
            expect(user?.active).toBe(true);
            expect(user?.verifiedAt).toBeTruthy();
        }
    });

    it('the warehouse account, which the shop module declares, holds the warehouse role', async () => {
        const membership = await accessService.membershipIn(
            SEED_IDS.warehouse,
            DEPLOYMENT_TENANT_ID,
            'tenant'
        );

        expect(membership?.role).toBe('warehouse');
    });

    it('the customer persona has recorded an analytics consent the gate will honour', async () => {
        const user = await userModel.findById(SEED_USER_ID);

        expect(user?.analyticsConsent).toBe(true);
        expect(user?.analyticsConsentAt).toBeInstanceOf(Date);
    });

    it('the two-factor persona has email 2FA armed and backup codes that verify', async () => {
        const user = await userModel
            .findOne({ email: seedCredentials.twoFactor.email })
            .select('+twoFactorMethods +twoFactorBackupCodes +twoFactorBackupCodeSalt');

        expect(user?.twoFactorEnabledAt).toBeDefined();
        expect(user?.twoFactorMethods.map((entry) => entry.method)).toEqual(['email']);
        for (const code of SEED_TWO_FACTOR_BACKUP_CODES)
            expect(user?.twoFactorBackupCodes).toContain(
                hashBackupCode(code, user!.twoFactorBackupCodeSalt!)
            );
    });

    it('order.otherPending is pending, a filler shopper owns it, and it holds real stock', async () => {
        const order = await orderModel.findById(subjects['order.otherPending']).exec();
        expect(order?.status).toBe('pending');
        /**
         * Neither the signed-in customer nor the administrator: staff and administrators do not
         * shop, and the `customer` account must not own the order meant to be foreign to it.
         */
        expect(order?.userId?.toString()).toBe(SEED_CUSTOMER_IDS.harper);

        const hold = await reservationModel
            .findOne({ orderId: subjects['order.otherPending'] })
            .exec();
        expect(hold?.status).toBe('held');
    });

    it('no order belongs to a staff member or an administrator, who do not shop', async () => {
        const staff = [
            SEED_ADMIN_ID,
            SEED_MANAGER_ID,
            SEED_IDS.warehouse,
            SEED_SUPPORT_ID,
            SEED_EDITOR_ID,
            SEED_MODERATOR_ID
        ];

        const owned = await orderModel.countDocuments({ userId: { $in: staff } }).exec();

        expect(owned).toBe(0);
    });

    it.each([
        ['order.paid', 'paid'],
        ['order.shipped', 'shipped'],
        ['order.delivered', 'delivered'],
        ['order.canceled', 'canceled']
    ])('%s is in status %s', async (subject, status) => {
        const order = await orderModel.findById(subjects[subject]).exec();
        expect(order?.status).toBe(status);
    });

    it('order.paidExpress is paid, tracked, unshipped, and sits on the non-admin account', async () => {
        const order = await orderModel.findById(subjects['order.paidExpress']).exec();
        expect(order?.status).toBe('paid');
        expect(order?.shippingMethod).toBe('express');
        expect(order?.userId?.toString()).toBe(SEED_USER_ID);

        // Nobody has started it: a shipment row would make "mark started" unreachable.
        const shipment = await shipmentModel
            .findOne({ orderId: subjects['order.paidExpress'] })
            .exec();
        expect(shipment).toBeNull();
    });

    it('every backdated order can still be saved: an order nobody reported on carries no half-built summary', async () => {
        /**
         * The pass that dates an order must not invent a `fulfillment` object for one that has none:
         * a save would then fail on the summary's required fields, a soft delete included.
         */
        const orders = await orderModel.find().exec();
        expect(orders.length).toBeGreaterThan(0);
        await Promise.all(orders.map((order) => order.validate()));
    });

    it('order.partiallyFulfilled has shipped one unit of three, so it is still processing', async () => {
        const order = await orderModel.findById(subjects['order.partiallyFulfilled']).exec();
        expect(order?.status).toBe('processing');
        expect(order?.fulfillment).toMatchObject({ shipped: true, remaining: 2, undelivered: 1 });

        const [shipment] = await shipmentModel
            .find({ orderId: subjects['order.partiallyFulfilled'] })
            .exec();
        expect(shipment.lines.map(({ quantity }) => quantity)).toEqual([1]);
    });

    it('order.onHold was held before anything left, with its reason', async () => {
        const order = await orderModel.findById(subjects['order.onHold']).exec();
        expect(order?.status).toBe('processing');
        expect(order?.fulfillment).toMatchObject({ shipped: false, remaining: 1, onHold: 1 });

        const held = await fulfillmentOrderModel
            .findOne({ orderId: subjects['order.onHold'] })
            .exec();
        expect(held).toMatchObject({ status: 'on_hold', holdReason: 'high_risk' });
    });

    it('order.remainderCanceled shipped one product and had the other canceled and refunded', async () => {
        const order = await orderModel.findById(subjects['order.remainderCanceled']).exec();
        expect(order?.status).toBe('shipped');
        expect(order?.fulfillment).toMatchObject({ shipped: true, remaining: 0 });

        const [cancellation] = await returnModel
            .find({ orderId: subjects['order.remainderCanceled'] })
            .exec();
        expect(cancellation).toMatchObject({ kind: 'cancellation', status: 'closed' });
        expect(cancellation.lines).toHaveLength(1);
        const payment = await paymentModel
            .findOne({ orderId: subjects['order.remainderCanceled'] })
            .exec();
        expect(payment?.refunds[0]).toMatchObject({ reason: 'cancellation' });
    });

    it('order.deliveredRecent is delivered today, inside its withdrawal window, and paid for by card', async () => {
        const order = await orderModel.findById(subjects['order.deliveredRecent']).exec();
        expect(order?.status).toBe('delivered');
        expect(order?.userId?.toString()).toBe(SEED_USER_ID);
        // Shipped somewhere, so the delivery charge is part of what a withdrawal refunds.
        expect(order?.shippingMethod).toBe('standard');
        expect(order!.withdrawUntil!.getTime()).toBeGreaterThan(Date.now());

        const payment = await paymentModel
            .findOne({ orderId: subjects['order.deliveredRecent'] })
            .exec();
        expect(payment?.status).toBe('succeeded');
        expect(payment?.method).toBe('card');
    });

    it('order.deliveredTwoLines is delivered today with two lines, the first of quantity two', async () => {
        const order = await orderModel.findById(subjects['order.deliveredTwoLines']).exec();
        expect(order?.status).toBe('delivered');
        expect(order?.userId?.toString()).toBe(SEED_USER_ID);
        expect(order!.withdrawUntil!.getTime()).toBeGreaterThan(Date.now());
        expect(order?.items.map((item) => item.quantity).toSorted()).toEqual([1, 2]);

        const payment = await paymentModel
            .findOne({ orderId: subjects['order.deliveredTwoLines'] })
            .exec();
        expect(payment?.method).toBe('card');
    });

    it('order.deliveredLongAgo was delivered at the start of the history, and its withdrawal window has closed', async () => {
        const order = await orderModel.findById(subjects['order.deliveredLongAgo']).exec();
        expect(order?.status).toBe('delivered');
        expect(order?.userId?.toString()).toBe(SEED_USER_ID);
        // Closed by a wide margin, so a deployment offering a longer period than today's still finds it shut.
        const closedFor = Date.now() - order!.withdrawUntil!.getTime();
        expect(closedFor).toBeGreaterThan(30 * 24 * 60 * 60 * 1000);

        const shipment = await shipmentModel
            .findOne({ orderId: subjects['order.deliveredLongAgo'] })
            .exec();
        expect(shipment?.deliveredAt!.getTime()).toBeLessThan(
            Date.now() - 60 * 24 * 60 * 60 * 1000
        );
    });

    it('return.requested and return.requestedSecond await an answer, each on its own open-window order', async () => {
        const returns = await Promise.all(
            ['return.requested', 'return.requestedSecond'].map((name) =>
                returnModel.findById(subjects[name]).exec()
            )
        );
        for (const opened of returns) {
            expect(opened?.status).toBe('requested');
            expect(opened?.reason).toBe('defective');
        }
        expect(String(returns[0]?.orderId)).not.toBe(String(returns[1]?.orderId));

        const orders = await orderModel
            .find({ _id: { $in: returns.map((opened) => opened!.orderId) } })
            .exec();
        for (const order of orders) {
            expect(order.status).toBe('delivered');
            expect(order.userId?.toString()).toBe(SEED_USER_ID);
            expect(order.withdrawUntil!.getTime()).toBeGreaterThan(Date.now());
        }
    });

    it('order.softDeleted is hidden, and sits on the non-admin account', async () => {
        const order = await orderModel.findById(subjects['order.softDeleted']).exec();
        expect(order?.deletedAt).toBeInstanceOf(Date);
        /**
         * The case this exists for is "the owner cannot see their own soft-deleted order", which
         * an admin-owned row could never catch.
         */
        expect(order?.userId?.toString()).toBe(SEED_USER_ID);
    });

    it('order.paidOffline was settled by a payment nobody took through the provider', async () => {
        const order = await orderModel.findById(subjects['order.paidOffline']).exec();
        expect(order?.status).toBe('paid');

        const payment = await paymentModel
            .findOne({ orderId: subjects['order.paidOffline'] })
            .exec();
        expect(payment?.method).toBe('cash');
        expect(payment?.status).toBe('succeeded');
    });

    it('order.awaitingTransfer is still pending, on a week-long hold', async () => {
        const order = await orderModel.findById(subjects['order.awaitingTransfer']).exec();
        expect(order?.status).toBe('pending');
        expect(order?.paymentMethod).toBe('bank_transfer');

        const hold = await reservationModel
            .findOne({ orderId: subjects['order.awaitingTransfer'] })
            .exec();
        expect(hold?.status).toBe('held');
    });

    it('payment.refunded names an order whose money went back', async () => {
        const payment = await paymentModel
            .findOne({ orderId: subjects['payment.refunded'] })
            .exec();
        expect(payment?.status).toBe('succeeded');
    });
});

describe('the history reads as a history', () => {
    it('spreads its orders across months rather than stacking them on boot', async () => {
        const orders = await orderModel.find().sort({ createdAt: 1 }).exec();
        expect(orders.length).toBeGreaterThan(20);

        // `createdAt` is optional on the contract type but always written by `timestamps: true`.
        const oldest = orders[0].createdAt!;
        const daysBack = (Date.now() - oldest.getTime()) / 86_400_000;
        expect(daysBack).toBeGreaterThan(30);
        /**
         * Inside `NODE_AUDIT_RETENTION_DAYS` (180), or the trail behind the oldest order is reaped
         * and the dataset contradicts itself in the one screen meant to explain it.
         */
        expect(daysBack).toBeLessThan(180);
    });

    it('moves an order and its audit trail together', async () => {
        const order = await orderModel.findById(subjects['order.delivered']).exec();
        const entry = await auditLogModel
            .findOne({ targetId: subjects['order.delivered'], action: 'order.created' })
            .exec();

        expect(entry).not.toBeNull();
        // `createdAt` is optional on the contract type but always written by `timestamps: true`.
        const drift = Math.abs(entry!.timestamp.getTime() - order!.createdAt!.getTime());
        expect(drift / 1000).toBeLessThan(60);
    });

    it('moves the withdrawal deadline with the order, so a delivered-weeks-ago order is past it', async () => {
        const order = await orderModel.findById(subjects['order.delivered']).exec();
        expect(order?.withdrawUntil).toBeDefined();

        /**
         * Delivery follows the checkout within seconds, so the deadline sits one withdrawal period
         * (30 days by default) after `createdAt`, rounded up to the end of that UTC day (the
         * window ends with the last hour of its last day). Left at boot time it would be weeks later.
         */
        const gapMs = order!.withdrawUntil!.getTime() - order!.createdAt!.getTime();
        const periodMs = 30 * 86_400_000;
        expect(gapMs).toBeGreaterThanOrEqual(periodMs);
        expect(gapMs - periodMs).toBeLessThan(2 * 86_400_000);
    });

    it.each([
        ['order.withdrawal-open', true],
        ['order.withdrawal-last-day', true],
        ['order.withdrawal-closed', false]
    ] as const)('%s offers its buyer the withdraw button: %s', async (subject, offered) => {
        const order = await orderModel.findById(subjects[subject]).exec();
        const wire = await orderService.withActions(order!, asCustomer(SEED_USER_ID));

        expect(wire.actions?.withdraw).toBe(offered);
    });

    it('accounts for every unit of stock with a movement the app wrote', async () => {
        /**
         * Nothing seeds `onHand`: the catalogue starts empty and takes delivery through
         * `POST /inventory/levels/{productId}/receive`, so a level with stock and no receipt
         * cannot exist. This reconciles every level against the ledger beside it —
         * `stockmovements`'s own docblock: summing `onHandDelta` over a product's rows
         * reproduces the counter.
         */
        const stocked = await stockLevelModel
            .find({ onHand: { $gt: 0 } })
            .select('productId onHand')
            .exec();
        expect(stocked.length).toBeGreaterThan(100);

        const ledgerTotals = await stockMovementModel.aggregate<{
            _id: Types.ObjectId;
            total: number;
        }>([
            { $match: { productId: { $in: stocked.map((level) => level.productId) } } },
            { $group: { _id: '$productId', total: { $sum: '$onHandDelta' } } }
        ]);
        const totalByProductId = new Map(ledgerTotals.map((row) => [String(row._id), row.total]));

        for (const level of stocked)
            expect(totalByProductId.get(String(level.productId))).toBe(level.onHand);
    });
});

describe('conformance: a produced row parses as the response the API would serve for it', () => {
    it('every product', async () => {
        const products = await productModel.find().exec();
        expect(products.length).toBeGreaterThan(0);

        for (const product of products)
            expect(() => CreateProduct201Response.parse(wireShape(product.toJSON()))).not.toThrow();
    });

    it('every order', async () => {
        const orders = await orderModel.find().exec();
        expect(orders.length).toBeGreaterThan(0);

        /**
         * `withActions` — not a bare `.toJSON()` — is the real serialization boundary: it is
         * also what resolves each line's `current` picture, live against the catalogue, which a
         * stored order never carries. See `orders/services/current.ts`.
         */
        for (const order of orders) {
            const wire = await orderService.withActions(order);
            expect(() => CreateOrder201Response.parse(wireShape(wire))).not.toThrow();
        }
    });

    it('every user', async () => {
        const users = await userModel.find().exec();
        expect(users.length).toBeGreaterThan(0);

        /**
         * `toUserContract` is the real serialization boundary: it adds the role and the `actions`
         * block the response requires, which a stored row never carries.
         */
        const { caller } = callerContextAs('admin');
        for (const user of users) {
            const wire = await userService.toUserContract(user, caller);
            expect(() => GetUserById200Response.parse(wireShape(wire))).not.toThrow();
        }
    });

    it('every audit log entry', async () => {
        const entries = await auditLogModel.find().exec();
        expect(entries.length).toBeGreaterThan(0);

        const entrySchema = ListAuditEntries200Response.shape.items.element;
        for (const entry of entries)
            expect(() => entrySchema.parse(wireShape(entry.toJSON()))).not.toThrow();
    });

    it('every address book entry', async () => {
        const books = await addressBookModel.find().exec();
        expect(books.length).toBeGreaterThan(0);

        const addressSchema = ListAddresses200Response.shape.addresses.element;
        for (const book of books) {
            // Decrypted first, same as every real reader (`addresses/repository.ts`'s
            // `decryptBook`) — `.toJSON()` alone would parse ciphertext, not what `GET
            // /account/addresses` actually serves.
            for (const item of book.items) Object.assign(item, decryptAddressItem(item));
            const { items } = wireShape(book.toJSON());
            expect(items.length).toBeGreaterThan(0);
            for (const address of items) expect(() => addressSchema.parse(address)).not.toThrow();
        }
    });

    // The second customer a two-shoppers journey logs in as: no staff persona can stand in for it.
    it('gives the second customer a default billing address, and no staff persona one', async () => {
        const holders = await addressBookModel.find().exec();
        const owners = holders.map((book) => book.userId.toString());

        expect(owners).toContain(SEED_SECOND_USER_ID);
        expect(owners).not.toContain(SEED_PENDING_EMAIL_ID);
        for (const staffId of [SEED_EDITOR_ID, SEED_MANAGER_ID, SEED_MODERATOR_ID, SEED_SUPPORT_ID])
            expect(owners).not.toContain(staffId);
    });
});
