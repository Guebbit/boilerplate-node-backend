/**
 * @module
 * The `shop` scenario's order book, written by driving the application rather than by inserting
 * rows: every order below was placed at `POST /cart/checkout`, paid at `POST /payments/…`,
 * shipped through the lifecycle and — where the story calls for it — declined, refunded,
 * canceled or deleted through the endpoint a person would use.
 *
 * What that buys, and what nothing written by hand can claim: the payments, stock movements,
 * reservations, shipments, audit entries and analytics events behind these orders are the real
 * ones, produced by the real code, and they stay right when that code changes.
 *
 * Runs ONCE per process — `scenarios/support/demo.ts` keeps the result in memory and replays it on every
 * restore.
 * @see docs/build/demo-profile.md#the-clock
 */

import { seedCredentials } from '@scenarios/accounts';
import { SEED_PRODUCT_IDS } from '../product-ids';
import { fillerProductId, openingStockFor, productFixtures } from '../products';
import { SEED_CUSTOMER_EMAILS, SEED_CUSTOMER_IDS } from '../users';
import { historyEdits } from '../module-fixtures';
import { withdrawalPeriodDays } from '@modules/orders/services';
import { PLAIN_PASSWORD } from '@modules/users/factories';
import { userModel } from '@modules/users/model';
import { signIn, type Caller } from './client';
import { backdateHistory } from './backdate';
import {
    startProcessing,
    shipOrder,
    shipPart,
    holdOrder,
    cancelRemainder,
    deliverOrder,
    cancelOrder,
    requestReturn,
    CARD,
    checkout,
    checkoutAndPay,
    hardDeleteProduct,
    openPayment,
    receiveStock,
    recordOfflinePayment,
    replaceProductImage,
    softDeleteOrder,
    submitCard,
    syncPayment,
    type Line
} from './actions';

/**
 * The oldest order in the shop, in days.
 *
 * Inside `NODE_AUDIT_RETENTION_DAYS` (180) on purpose: the audit trail is TTL-reaped on
 * `timestamp`, so an order backdated past the window would still be here with its own history
 * silently gone — a dataset that contradicts itself in the one screen that exists to explain it.
 */
const OLDEST_DAYS = 80;

/** One filler shopper's order: whose it is, and its lines as `[productIndex, quantity]` pairs. */
interface FillerOrder {
    /** Which seeded shopper placed the order. */
    customer: keyof typeof SEED_CUSTOMER_IDS;
    /** The basket: an index into the filler catalogue, and how many. */
    lines: [productIndex: number, quantity: number][];
}

/**
 * The customer base's own history — seven small shoppers with one modest order each, three
 * medium ones with two fuller orders apiece.
 *
 * Its job is VOLUME: the analytics and order-list screens need more than the handful of named
 * rows below to look like a shop rather than a fixture file. Each draws different rows from the
 * combinatorial catalogue so the ten don't all buy the same thing.
 */
const FILLER_ORDERS: FillerOrder[] = [
    { customer: 'amelia', lines: [[3, 1]] },
    { customer: 'benjamin', lines: [[15, 1]] },
    { customer: 'chloe', lines: [[27, 2]] },
    { customer: 'daniel', lines: [[42, 1]] },
    { customer: 'grace', lines: [[58, 1]] },
    { customer: 'felix', lines: [[71, 1]] },
    { customer: 'priya', lines: [[89, 2]] },
    {
        customer: 'marcus',
        lines: [
            [5, 2],
            [46, 1]
        ]
    },
    {
        customer: 'marcus',
        lines: [
            [63, 1],
            [97, 3],
            [112, 1]
        ]
    },
    {
        customer: 'harper',
        lines: [
            [8, 2],
            [50, 2]
        ]
    },
    {
        customer: 'harper',
        lines: [
            [70, 1],
            [99, 1],
            [120, 2]
        ]
    },
    {
        customer: 'isla',
        lines: [
            [12, 1],
            [40, 3]
        ]
    },
    {
        customer: 'isla',
        lines: [
            [66, 2],
            [95, 1],
            [118, 2]
        ]
    }
];

/**
 * The `customer` account's own three large orders — more lines and higher quantities than any
 * filler shopper's, so "this account has a long history" is a property of the data rather than a
 * claim. Stated as lines rather than as {@link FillerOrder}s because they mix named catalogue
 * rows with filler ones.
 */
const CUSTOMER_ORDERS: Line[][] = [
    [
        { productId: SEED_PRODUCT_IDS.dogFoodStandard, quantity: 3 },
        { productId: SEED_PRODUCT_IDS.dogBedPremium, quantity: 2 },
        { productId: fillerProductId(25), quantity: 4 },
        { productId: fillerProductId(77), quantity: 1 }
    ],
    [
        { productId: fillerProductId(9), quantity: 5 },
        { productId: fillerProductId(48), quantity: 2 },
        { productId: fillerProductId(101), quantity: 3 }
    ],
    [
        { productId: fillerProductId(31), quantity: 2 },
        { productId: fillerProductId(64), quantity: 6 },
        { productId: fillerProductId(110), quantity: 1 },
        { productId: fillerProductId(4), quantity: 2 }
    ]
];

/**
 * The baskets left sitting in the shop when the flows finish — `[whose, lines]`.
 *
 * Filled LAST, and through `POST /cart/items` like everything else here, for a reason that is not
 * stylistic: a checkout empties the cart it came from, so any cart written before these flows ran
 * would be gone by the time anyone looked. Only three people have one — absence and an empty cart
 * are the same state, so "has never added anything" is most of the customer base's fixture. Never
 * the shop owner's: staff and administrators do not shop.
 */
const CARTS: [who: keyof typeof SEED_CUSTOMER_IDS, lines: Line[]][] = [
    [
        'marcus',
        [
            { productId: fillerProductId(10), quantity: 2 },
            { productId: fillerProductId(34), quantity: 1 }
        ]
    ],
    [
        'harper',
        [
            { productId: fillerProductId(58), quantity: 1 },
            { productId: fillerProductId(82), quantity: 3 }
        ]
    ],
    [
        'isla',
        [
            { productId: fillerProductId(20), quantity: 2 },
            { productId: fillerProductId(106), quantity: 1 }
        ]
    ]
];

/** The named rows' lines, small enough that any one product's shelf can carry all of them. */
const DOG_FOOD = (quantity: number): Line[] => [
    { productId: SEED_PRODUCT_IDS.dogFoodStandard, quantity }
];

/** The stocked, withdrawable filler product `order.deliveredTwoLines` buys beside the dog food. */
const TWO_LINES_FILLER_INDEX = 126;

/** Every line every flow below will buy — the demand the opening receipts have to cover. */
const plannedDemand = (): Map<string, number> => {
    const demand = new Map<string, number>();
    const add = ({ productId, quantity }: Line) =>
        demand.set(productId, (demand.get(productId) ?? 0) + quantity);

    for (const { lines } of FILLER_ORDERS)
        for (const [index, quantity] of lines) add({ productId: fillerProductId(index), quantity });
    for (const lines of CUSTOMER_ORDERS) for (const line of lines) add(line);
    /**
     * The named rows below, in the order they appear: nine dog-food orders and the one big bed
     * order (one cart line, so at most `cartLineMax()` units). Overstated rather than counted line
     * by line — a shelf with spare units on it is a shop, and a shelf one unit short is a checkout
     * that fails three hundred requests into a boot.
     */
    add({ productId: SEED_PRODUCT_IDS.dogFoodStandard, quantity: 50 });
    add({ productId: SEED_PRODUCT_IDS.dogBedPremium, quantity: 15 });
    /**
     * The three `current`-image demo rows below, each bought alone once and again inside
     * `order.mixedImageStates` — two units apiece.
     */
    for (const index of [121, 122, 123]) add({ productId: fillerProductId(index), quantity: 2 });
    // The two products `order.remainderCanceled` buys one of each of.
    for (const index of [124, 125]) add({ productId: fillerProductId(index), quantity: 2 });
    // The filler line of `order.deliveredTwoLines`.
    add({ productId: fillerProductId(TWO_LINES_FILLER_INDEX), quantity: 1 });

    return demand;
};

/**
 * Put every product's opening stock on the shelf — `POST /inventory/levels/{productId}/receive`, before anyone can
 * buy anything, since the catalogue seeds with no stock.
 *
 * Each receipt is the catalogue's own opening figure PLUS what the flows are about to buy, so a
 * shelf is never left at the figure `scenarios/products.ts` describes MINUS a history — which
 * would be the one number in the shop nothing explains. The named rows' demand is overstated (see
 * {@link plannedDemand}), so theirs settle a little above their figure rather than exactly on it.
 *
 * The out-of-stock subject gets no receipt at all — that is the whole reason it is in the
 * catalogue.
 *
 * @param owner - a caller holding `inventory.any.create`
 */
const openEveryShelf = async (owner: Caller): Promise<void> => {
    const demand = plannedDemand();

    for (const product of productFixtures) {
        const productId = product._id.toString();
        if (productId === SEED_PRODUCT_IDS.scratchPostOutOfStock) continue;

        const quantity = openingStockFor(productId) + (demand.get(productId) ?? 0);
        if (quantity > 0) await receiveStock(owner, productId, quantity);
    }
};

/**
 * Sign in every filler shopper at once.
 *
 * Concurrent, unlike everything else here: each login is an argon2id comparison, and ten of
 * them in series is most of what this runner costs. Nothing they do afterwards is concurrent —
 * the story's order is the point.
 */
const signInCustomerBase = (baseUrl: string): Promise<Map<string, Caller>> =>
    Promise.all(
        Object.entries(SEED_CUSTOMER_EMAILS).map(([key, email]) =>
            signIn(baseUrl, email, PLAIN_PASSWORD).then((caller): [string, Caller] => [key, caller])
        )
    ).then((entries) => new Map(entries));

/**
 * The two catalogue edits the audit trail exists to show: a price, and a dictionary entry.
 *
 * Runs after every order — an operator edits a shop that already has customers, and an audit row
 * dated before the orders it sits among would read as a shop edited before it opened.
 */
const driveCatalogEdits = async (owner: Caller): Promise<void> => {
    await owner.call('PATCH', `/products/${SEED_PRODUCT_IDS.dogFoodStandard}`, {
        /**
         * A price change is the edit an operator makes most, and the one an audit reader most
         * wants to see a trail for.
         */
        price: '71.00'
    });

    /**
     * Each module that owns a piece of the story contributes its own edit (`module-fixtures.ts`'s
     * `driveHistoryEdit`), so deleting a module removes its step along with everything else it
     * owns, instead of leaving a call here for the flow to 404 on.
     */
    for (const edit of historyEdits()) await edit(owner);
};

/**
 * Ban `marcus`, so the trail carries the one action a moderator screen exists for.
 *
 * Last of all, and after every shopper has signed out: he places two of the orders above, and a
 * banned account cannot use the session it placed them with.
 *
 * `POST …/deactivate`, the action endpoint: a status change is not a field of PUT or PATCH.
 */
const banOneCustomer = (owner: Caller): Promise<void> =>
    owner.call('POST', `/users/${SEED_CUSTOMER_IDS.marcus}/deactivate`).then(() => undefined);

/**
 * Every caller signs out of every device — `DELETE /account/sessions`.
 *
 * Not housekeeping: a login writes a refresh token onto the user document, and twelve accounts
 * signed in at build time would ship twelve phantom sessions in the demo dataset. They are an
 * artifact of HOW the shop was built, not part of the story it tells — the customer who ordered
 * in March is not still logged in — and the paired frontend's sessions screen counts what it
 * finds.
 */
const signOutEveryone = (callers: Caller[]): Promise<void> =>
    Promise.all(callers.map((caller) => caller.call('DELETE', '/account/sessions'))).then(
        () => undefined
    );

/**
 * The signed-in caller shopping as `who` — one of the customer base. Never the shop owner: an
 * administrator holds no basket, so an owner-owned order would be one only another admin could
 * ship.
 *
 * A throw rather than a silent skip: a name with no session behind it means this file and
 * `scenarios/users.ts` have drifted, and an order quietly never placed would surface weeks later
 * as a missing row with nothing pointing at the cause.
 *
 * @param base - every filler shopper, as {@link signInCustomerBase} signed them in
 * @param who - a `SEED_CUSTOMER_IDS` key
 * @throws {Error} when nothing signed in under that name
 */
const shopperFor = (base: ReadonlyMap<string, Caller>, who: string): Caller => {
    const shopper = base.get(who);
    if (!shopper) throw new Error(`shop history: no signed-in caller for "${who}"`);

    return shopper;
};

/**
 * Refuse to seed a shop the `order.awaitingTransfer` guarantee cannot hold in.
 *
 * Bank transfer is offered only once the deployment names a beneficiary and an IBAN
 * (`src/modules/shop/config.ts`), and the `shop` scenario declares a row that
 * needs it — so an unconfigured deployment has to fail here, naming the two variables, rather
 * than three hundred requests later on a 409 that says `CART_PAYMENT_METHOD_NOT_AVAILABLE`.
 *
 * @throws {Error} when `GET /payments/methods` does not offer `bank_transfer`
 */
const requireBankTransfer = (owner: Caller): Promise<void> =>
    owner.call<{ methods: { id: string }[] }>('GET', '/payments/methods').then(({ methods }) => {
        if (methods.some((method) => method.id === 'bank_transfer')) return;
        throw new Error(
            'the shop scenario needs bank transfer offered — set NODE_BANK_TRANSFER_BENEFICIARY and NODE_BANK_TRANSFER_IBAN'
        );
    });

/**
 * Drive the whole history against a running app, oldest row first.
 *
 * The ORDER of what follows is the specification: every order shipped before the delivery block
 * below is delivered together there, so an order meant to stay in transit has to be shipped
 * after it. The same reasoning puts the ban last.
 *
 * @param baseUrl - a listening app, without a trailing slash
 * @returns the flow-produced subject ids (`order.paid`, `payment.refunded`, …), after every order
 *          has been moved into the past (`./backdate`)
 * @throws {ScenarioFlowError} on any call that should have succeeded and did not
 */
export const driveShopHistory = async (
    baseUrl: string
): Promise<Readonly<Record<string, string>>> => {
    const { admin, user } = seedCredentials;
    const owner = await signIn(baseUrl, admin.email, admin.password, admin.totpSecret);
    const customer = await signIn(baseUrl, user.email, user.password);

    await requireBankTransfer(owner);
    await openEveryShelf(owner);

    const subjects: Record<string, string> = {};

    /**
     * Every order that will be moved into the past, in the sequence it was placed — which is what
     * lets the ages below run oldest to newest, so the shop's history reads as a shop's does: a
     * steady trickle rather than everything on one afternoon. The two orders still holding stock
     * never pass through here and stay dated today.
     */
    const placed: string[] = [];
    const dated = (orderId: string): string => {
        placed.push(orderId);
        return orderId;
    };

    /**
     * ── The customer base's volume, and the `customer` account's own long history ──────────────
     * Every order shipped in this block is delivered together, below — everything shipped AFTER
     * that point stays in transit, which is what makes `order.shipped` below mean something.
     */
    const shippedBeforeDelivery: string[] = [];
    const base = await signInCustomerBase(baseUrl);
    for (const { customer: who, lines } of FILLER_ORDERS) {
        const orderId = dated(
            await checkoutAndPay(
                shopperFor(base, who),
                lines.map(([index, quantity]) => ({ productId: fillerProductId(index), quantity }))
            )
        );
        await startProcessing(owner, orderId);
        await shipOrder(owner, orderId);
        shippedBeforeDelivery.push(orderId);
    }

    for (const lines of CUSTOMER_ORDERS) {
        const orderId = dated(await checkoutAndPay(customer, lines));
        await startProcessing(owner, orderId);
        await shipOrder(owner, orderId);
        shippedBeforeDelivery.push(orderId);
    }

    // The one named row that has to be delivered rather than in transit — placed before the rest.
    subjects['order.delivered'] = dated(await checkoutAndPay(customer, DOG_FOOD(1)));
    await startProcessing(owner, subjects['order.delivered']);
    await shipOrder(owner, subjects['order.delivered']);
    shippedBeforeDelivery.push(subjects['order.delivered']);

    // Every parcel shipped above arrives. Everything shipped after this line stays in transit.
    for (const orderId of shippedBeforeDelivery) await deliverOrder(owner, orderId);

    /**
     * Delivered TODAY, never backdated: the withdrawal window (and a return's) runs from the
     * delivery, so these are the rows where it is still open — `order.delivered` above is weeks
     * past it. Standard shipping, so the refund has a delivery charge to give back or keep.
     * Paid through a real card, which is why they are seeded and not built by a journey.
     */
    const deliveredToday = async (): Promise<string> => {
        const orderId = await checkoutAndPay(customer, DOG_FOOD(1), {
            shippingMethodId: 'standard'
        });
        await startProcessing(owner, orderId);
        await shipOrder(owner, orderId);
        await deliverOrder(owner, orderId);
        return orderId;
    };
    subjects['order.deliveredRecent'] = await deliveredToday();

    /**
     * Two lines, delivered today: one single-product order cannot show "part of a line", "the other
     * line" and "the last unit" together. Dog food twice plus one filler unit.
     */
    subjects['order.deliveredTwoLines'] = await (async (): Promise<string> => {
        const orderId = await checkoutAndPay(
            customer,
            [...DOG_FOOD(2), { productId: fillerProductId(TWO_LINES_FILLER_INDEX), quantity: 1 }],
            { shippingMethodId: 'standard' }
        );
        await startProcessing(owner, orderId);
        await shipOrder(owner, orderId);
        await deliverOrder(owner, orderId);
        return orderId;
    })();

    /**
     * Delivered at the very start of the shop's history, so its withdrawal window closed long ago
     * whatever period a deployment offers: `order.delivered` is only as old as its place in the
     * sequence, which a longer period can put back inside the window. Not in `dated()`: its age is
     * this one, not a share of the spread, so it is set explicitly when the ages are built below.
     */
    subjects['order.deliveredLongAgo'] = await deliveredToday();

    // Two defective-goods requests nobody has answered — the queue support works through.
    const firstDefective = await deliveredToday();
    subjects['return.requested'] = await requestReturn(
        customer,
        firstDefective,
        'defective',
        'The bag arrived torn open.'
    );
    const secondDefective = await deliveredToday();
    subjects['return.requestedSecond'] = await requestReturn(
        customer,
        secondDefective,
        'defective',
        'Not the food I ordered.'
    );

    // ── The named rows, each a branch the storefront or the admin actually has a screen for ────
    subjects['order.paid'] = dated(await checkoutAndPay(customer, DOG_FOOD(2)));

    /**
     * Paid and waiting for the warehouse, by EXPRESS: a tracked method, so shipping it needs a
     * tracking code — the one thing the pickup `order.paid` above can never ask for.
     */
    subjects['order.paidExpress'] = dated(
        await checkoutAndPay(customer, DOG_FOOD(1), { shippingMethodId: 'express' })
    );

    // A card refused, then the same order paid with another — the retry the payment form offers.
    const retried = dated(await checkout(customer, DOG_FOOD(1)));
    const retriedPayment = await openPayment(customer, retried);
    await submitCard(customer, retriedPayment, CARD.declined);
    await submitCard(customer, retriedPayment, CARD.visa);

    // A 3-D Secure challenge: `requires_action`, finished at the provider, then reported back.
    const challenged = dated(await checkout(customer, DOG_FOOD(1)));
    const challengedPayment = await openPayment(customer, challenged);
    await submitCard(customer, challengedPayment, CARD.challenge);
    await syncPayment(customer, challengedPayment);

    // Canceled by the customer before paying — the stock comes back.
    subjects['order.canceled'] = dated(await checkout(customer, DOG_FOOD(2)));
    await cancelOrder(customer, subjects['order.canceled']);

    /**
     * Paid, then canceled by the operator: `payments` hears `ORDER_CANCELED` and returns it.
     * The subject is the ORDER's id, not the payment's, because `GET /orders/{id}/payments`
     * is the only way to read a payment back — a payment id would name a row nothing can fetch.
     */
    subjects['payment.refunded'] = dated(await checkoutAndPay(customer, DOG_FOOD(1)));
    await cancelOrder(owner, subjects['payment.refunded']);

    /**
     * The soft-deleted order sits on the NON-admin account on purpose: the case it exercises is
     * "the owner cannot see their own soft-deleted order", which ownership-only scoping would
     * wrongly allow and an admin-owned row could never catch.
     */
    subjects['order.softDeleted'] = dated(await checkoutAndPay(customer, DOG_FOOD(1)));
    // Only a canceled order can be hidden: cancel it (which refunds it), then hide it.
    await cancelOrder(owner, subjects['order.softDeleted']);
    await softDeleteOrder(owner, subjects['order.softDeleted']);

    /**
     * Money that arrived at the counter — recorded by hand, settled through the same path a card
     * payment takes.
     */
    subjects['order.paidOffline'] = dated(await checkout(customer, DOG_FOOD(1)));
    await recordOfflinePayment(owner, subjects['order.paidOffline'], 'cash');

    /**
     * The customer's shipped order, placed last of the dated rows so the courier tick above has
     * already been and gone — this is the one parcel in transit. `standard` shipping against a
     * basket well over the free-above threshold, so what it froze is 0 rather than the rate card.
     */
    subjects['order.shipped'] = dated(
        await checkout(customer, [{ productId: SEED_PRODUCT_IDS.dogBedPremium, quantity: 10 }], {
            shippingMethodId: 'standard'
        })
    );
    await submitCard(customer, await openPayment(customer, subjects['order.shipped']), CARD.visa);
    await startProcessing(owner, subjects['order.shipped']);
    await shipOrder(owner, subjects['order.shipped']);

    /**
     * The three states splitting an order into shipments adds. Paid by card, so each has a payment
     * behind it; none is delivered, so each is still the shop's to work.
     *
     * Three units, one has left: `processing`, `partially_fulfilled`, the other two still to ship.
     */
    subjects['order.partiallyFulfilled'] = dated(await checkoutAndPay(customer, DOG_FOOD(3)));
    await startProcessing(owner, subjects['order.partiallyFulfilled']);
    await shipPart(
        owner,
        subjects['order.partiallyFulfilled'],
        SEED_PRODUCT_IDS.dogFoodStandard,
        1
    );

    // Held back by staff before anything left: the warehouse's "not yet", with its reason.
    subjects['order.onHold'] = dated(await checkoutAndPay(customer, DOG_FOOD(1)));
    await startProcessing(owner, subjects['order.onHold']);
    await holdOrder(owner, subjects['order.onHold'], 'high_risk');

    // Two products, one shipped, and the buyer canceled the other: shipped and refunded in part.
    subjects['order.remainderCanceled'] = dated(
        await checkoutAndPay(customer, [
            { productId: fillerProductId(124), quantity: 1 },
            { productId: fillerProductId(125), quantity: 1 }
        ])
    );
    await startProcessing(owner, subjects['order.remainderCanceled']);
    await shipPart(owner, subjects['order.remainderCanceled'], fillerProductId(124), 1);
    await cancelRemainder(customer, subjects['order.remainderCanceled']);

    /**
     * An order line resolves its picture LIVE against the catalogue product it still names,
     * never a frozen one — so the branch that matters here is what happened to the CATALOGUE ROW
     * after these were bought, not the order. Three products, three fates, plus one order that
     * buys all three at once so a single response shows every branch side by side. The catalogue
     * edits run AFTER every checkout below, so none of these orders is placed against an
     * already-deleted product.
     */
    subjects['order.imageUnchanged'] = dated(
        await checkoutAndPay(customer, [{ productId: fillerProductId(121), quantity: 1 }])
    );
    subjects['order.imageReplaced'] = dated(
        await checkoutAndPay(customer, [{ productId: fillerProductId(122), quantity: 1 }])
    );
    subjects['order.productDeleted'] = dated(
        await checkoutAndPay(customer, [{ productId: fillerProductId(123), quantity: 1 }])
    );
    subjects['order.mixedImageStates'] = dated(
        await checkoutAndPay(customer, [
            { productId: fillerProductId(121), quantity: 1 },
            { productId: fillerProductId(122), quantity: 1 },
            { productId: fillerProductId(123), quantity: 1 }
        ])
    );
    // 121 gets no edit at all — `order.imageUnchanged` is the control the other two contrast with.
    await replaceProductImage(owner, fillerProductId(122));
    await hardDeleteProduct(owner, fillerProductId(123));

    /**
     * One delivered order per withdrawal-window state, aged from the period rather than a literal.
     * Shipped by standard, so a withdrawal journey's refund has a delivery charge to give back.
     * Backdating moves `withdrawUntil` by the same days as the delivery, so each keeps its state
     * whatever the period is. Kept out of `placed`: the even spread below would land them anywhere.
     */
    const period = withdrawalPeriodDays();
    const windowAges: Record<string, number> = {};
    const deliveredForWindow = async (subject: string, daysBack: number): Promise<void> => {
        const orderId = await checkoutAndPay(customer, DOG_FOOD(1), {
            shippingMethodId: 'standard'
        });
        await startProcessing(owner, orderId);
        await shipOrder(owner, orderId);
        await deliverOrder(owner, orderId);
        subjects[subject] = orderId;
        windowAges[orderId] = daysBack;
    };
    await deliveredForWindow('order.withdrawal-open', 1);
    await deliveredForWindow('order.withdrawal-last-day', period);
    // One day past the announced last day is the silent grace day (still open), so closed is two.
    await deliveredForWindow('order.withdrawal-closed', period + 2);

    /**
     * The two rows that stay dated TODAY, because both are still holding stock against a
     * deadline: backdating either would leave a hold that expired before the shop opened.
     */
    /**
     * A shopper other than the `customer` account: the unpaid order that is NOT the signed-in
     * customer's, which an operator may work and a customer must never reach.
     */
    subjects['order.otherPending'] = await checkout(shopperFor(base, 'harper'), DOG_FOOD(2));
    subjects['order.awaitingTransfer'] = await checkout(customer, DOG_FOOD(1), {
        paymentMethod: 'bank_transfer'
    });

    /* The baskets people are still shopping with — after every checkout, which empties one. */
    for (const [who, lines] of CARTS) {
        const shopper = shopperFor(base, who);
        for (const line of lines) await shopper.call('POST', '/cart/items', line);
    }

    await driveCatalogEdits(owner);

    /**
     * Everyone signs out, then the owner bans `marcus` and signs out himself. The ORDER is the
     * point: a ban lands on an account that is no longer holding a session, and the owner is the
     * last one able to act.
     */
    await signOutEveryone([customer, ...base.values()]);
    await banOneCustomer(owner);
    await signOutEveryone([owner]);

    /**
     * The owner's sign-in spent an authenticator code, and the copy a restore replays would keep it
     * spent for whoever signs in next as the same account (a Cypress login in the same half-minute).
     * Mongoose `updateMany` with the positional `$[]`: unset the mark on every method of the row.
     */
    await userModel.updateMany(
        { email: admin.email, 'twoFactorMethods.lastUsedStep': { $exists: true } },
        { $unset: { 'twoFactorMethods.$[].lastUsedStep': '' } },
        { timestamps: false }
    );

    /* Spread the placed orders evenly from `OLDEST_DAYS` ago up to yesterday. */
    const ages = Object.fromEntries(
        placed.map((orderId, index) => [
            orderId,
            Math.round(OLDEST_DAYS * (1 - index / placed.length))
        ])
    );

    ages[subjects['order.deliveredLongAgo']] = OLDEST_DAYS;

    await backdateHistory({ ...ages, ...windowAges });

    return subjects;
};
