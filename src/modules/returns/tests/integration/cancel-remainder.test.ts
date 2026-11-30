/**
 * @module
 * Cancelling what has not shipped: a Return of `kind: cancellation`, closed when made — against a
 * real database and the real `fake` payment provider. What is worth pinning: the lines, the stock,
 * the order's summary and the Return row commit together; the money is the canceled lines plus the
 * delivery only on the cancel (or return) that takes the LAST unit, and never twice; the buyer's
 * door and staff's (under the refund key) differ in who may use them; and what `GET /returns/options`
 * quotes is what the cancel then refunds.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { registerCheckoutModules } from '@tests/checkout-modules';
import { withEnvironmentOverrides } from '@tests/environment';
import { resetDomainEvents } from '@kernel/events';
import { outboxEventModel, settleOutboxNudges } from '@kernel/outbox';
import {
    asAdmin,
    asCustomer,
    asModerator,
    asRole,
    callerContextAs,
    testCallerContext
} from '@tests/callers';
import { asReject } from '@tests/response';
import { registerAuditSink, type AuditEntry } from '@infrastructure/observability/audit';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { createUser } from '@modules/users/tests/factories';
import { createProduct, countersOf } from '@modules/products/tests/factories';
import {
    createOrder,
    forceOrderStatus,
    readOrder,
    setWithdrawUntil,
    timelineOf,
    toOrderItem
} from '@modules/orders/tests/factories';
import { withdrawUntilFrom, withdrawalRefundDueBy } from '@modules/orders';
import { shopTimezone } from '@modules/shop';
import { refundOrderPayment, storedRefundStamps } from '@modules/payments/tests/factories';
import {
    deliverEverything,
    fulfillmentOrdersOf,
    shipmentsOf
} from '@modules/delivery/tests/factories';
import { deliveryService } from '@modules/delivery';
import { OrderStatus } from '@types';
import { inventoryService } from '@modules/inventory';
import paymentsModule from '@modules/payments/module';
import { paymentService } from '@modules/payments';
import { fakePaymentProvider } from '@scenarios/support/doubles/payments/fake';
import { enqueueEmail } from '@infrastructure/adapters/mailer';
import returnsModule from '../../module';
import { returnService } from '../../services';
import { returnRepository } from '../../repository';
import { seedMembership } from '@modules/access/tests/factories';

jest.mock('@infrastructure/adapters/mailer', () => ({
    __esModule: true,
    enqueueEmail: jest.fn()
}));

/** Stands in for the mail queue; the cases assert which mail was enqueued. */
const mockEnqueueEmail = enqueueEmail as jest.MockedFunction<typeof enqueueEmail>;

/** The `returns.notice` mails queued so far. */
const returnNotices = () =>
    mockEnqueueEmail.mock.calls.filter(([, template]) => template === 'returns.notice');

setupTestDb();

beforeEach(() => {
    registerCheckoutModules([paymentsModule, returnsModule]);
});

afterEach(() => {
    resetDomainEvents();
    jest.restoreAllMocks();
});

/** A distinct address per customer. */
let customers = 0;

/**
 * Two shirts (30.00) and a mug (10.00) with 5.00 of delivery on top — 75.00, paid by card, the
 * units held and sold for real — and only the shirts shipped. The mug is the remainder.
 */
const partlyShipped = async (
    mugOverrides: Parameters<typeof createProduct>[0] = {},
    madeDaysAgo = 0
) => {
    const { user, shirt, mug, orderId } = await paidMixed(
        mugOverrides,
        OrderStatus.processing,
        madeDaysAgo
    );
    const [fulfillmentOrder] = await fulfillmentOrdersOf(orderId);
    const shipped = await deliveryService.shipFulfillmentOrder(
        String(fulfillmentOrder._id),
        { lines: [{ productId: String(shirt._id), quantity: 2 }] },
        asAdmin(),
        callerContextAs('admin')
    );
    if (!shipped.success) throw new Error('ship refused');
    return {
        user,
        shirt,
        mug,
        orderId,
        fulfillmentOrderId: String(fulfillmentOrder._id)
    };
};

/**
 * The same order before anything shipped: two shirts and a mug, 75.00 with delivery, paid by card
 * and `processing`. A mug that is `noWithdrawal` gets a fulfillment order of its own.
 */
const paidMixed = async (
    mugOverrides: Parameters<typeof createProduct>[0] = {},
    status: OrderStatus = OrderStatus.processing,
    madeDaysAgo = 0
) => {
    customers += 1;
    const user = await createUser({ email: `cancel-${customers}@example.com` });
    const shirt = await createProduct({ title: 'Shirt', price: '30.00', onHand: 10 });
    const mug = await createProduct({ title: 'Mug', price: '10.00', onHand: 10, ...mugOverrides });
    const order = await createOrder(user, [toOrderItem(shirt, 2), toOrderItem(mug, 1)], {
        shippingMethod: 'standard',
        shippingCost: '5.00',
        createdAt: new Date(Date.now() - madeDaysAgo * 86_400_000).toISOString()
    });
    const orderId = String(order._id);
    await inventoryService.reserveForOrder(orderId, [
        { productId: String(shirt._id), quantity: 2 },
        { productId: String(mug._id), quantity: 1 }
    ]);
    const intent = await paymentService.createIntent(orderId, asCustomer(user.id));
    if (!intent.success) throw new Error('intent refused');
    await paymentService.confirmPayment(
        intent.data.id,
        'pm_card_visa',
        asCustomer(user.id),
        callerContextAs('customer', user.id)
    );
    await forceOrderStatus(orderId, status);
    return { user, shirt, mug, orderId };
};

/** What the arranging helper hands each case. */
type Fixture = Awaited<ReturnType<typeof partlyShipped>>;

/** The buyer's own request to cancel what has not shipped. */
const buyerCancels = (fixture: Fixture) =>
    returnService.createReturn(
        {
            orderId: fixture.orderId,
            reason: 'withdrawal',
            kind: 'cancellation',
            fulfillmentOrderId: fixture.fulfillmentOrderId
        },
        asCustomer(fixture.user.id),
        callerContextAs('customer', fixture.user.id)
    );

/**
 * A created cancellation, or a loud failure.
 * @throws {Error} when the outcome is a refusal
 */
const created = (outcome: Awaited<ReturnType<typeof returnService.createReturn>>) => {
    if (!outcome.success)
        throw new Error(`expected a cancellation: ${JSON.stringify(outcome.errors)}`);
    return outcome.data;
};

/** Withdraw from everything that shipped and take the goods back, as staff would. */
const returnShippedGoods = async (
    fixture: Fixture,
    reason: 'withdrawal' | 'defective' = 'withdrawal'
) => {
    const outcome = await returnService.createReturn(
        { orderId: fixture.orderId, reason },
        asCustomer(fixture.user.id),
        callerContextAs('customer', fixture.user.id)
    );
    const opened = created(outcome);
    if (reason !== 'withdrawal')
        await returnService.approveReturn(String(opened._id), callerContextAs('admin'));
    const received = await returnService.receiveReturn(
        String(opened._id),
        {},
        callerContextAs('admin')
    );
    if (!received.success) throw new Error('receipt refused');
    return received.data;
};

/** What the payment has refunded so far, and each refund's reason and amount. */
const refundsOf = async (orderId: string) => {
    const result = await paymentService.getForOrder(orderId, asAdmin());
    if (!result.success) throw new Error('no payment');
    return result.data.refunds.map(({ reason, amount }) => ({ reason, amount }));
};

describe('the buyer cancelling what has not shipped', () => {
    it('writes a closed cancellation of the remainder, refunds its lines, and gives the units back', async () => {
        const fixture = await partlyShipped();

        const cancellation = created(await buyerCancels(fixture));

        expect(cancellation).toMatchObject({ status: 'closed', kind: 'cancellation' });
        expect(String(cancellation.fulfillmentOrderId)).toBe(fixture.fulfillmentOrderId);
        expect(
            cancellation.lines.map(({ productId, quantity }) => [String(productId), quantity])
        ).toEqual([[String(fixture.mug._id), 1]]);
        expect(cancellation.refundAmount).toBe('10.00');
        expect(await refundsOf(fixture.orderId)).toEqual([
            { reason: 'cancellation', amount: '10.00' }
        ]);
        // The mug goes back on sale; the shirts that left stay out of the shelf's count.
        expect(await countersOf(fixture.mug._id)).toEqual({
            onHand: 10,
            reserved: 0,
            available: 10
        });
        expect(await countersOf(fixture.shirt._id)).toEqual({
            onHand: 8,
            reserved: 0,
            available: 8
        });
    });

    it('is born closed all the same when the payment has nothing left, and tells staff with the short fact', async () => {
        const fixture = await partlyShipped();
        await refundOrderPayment(fixture.orderId, asAdmin(), callerContextAs('admin'), {
            amount: '75.00'
        });

        const cancellation = created(await buyerCancels(fixture));

        expect(cancellation.status).toBe('closed');
        const facts = await outboxEventModel
            .find({ name: 'payment.return_refund_short' })
            .lean()
            .exec();
        expect(facts.map(({ payload }) => payload)).toEqual([
            expect.objectContaining({
                returnId: String(cancellation._id),
                orderId: fixture.orderId,
                opened: '0.00'
            })
        ]);
    });

    it('stamps the refund with the end of the shop day 14 days after the request', async () => {
        const fixture = await partlyShipped();

        const cancellation = created(await buyerCancels(fixture));

        expect(await storedRefundStamps(fixture.orderId)).toEqual([
            expect.objectContaining({
                dueRule: 'withdrawal',
                dueBy: withdrawalRefundDueBy(cancellation.requestedAt, shopTimezone())
            })
        ]);
    });

    it('closes the fulfillment order, reports nothing left, and moves the order to shipped while a shipment is out', async () => {
        const fixture = await partlyShipped();

        await buyerCancels(fixture);

        const [fulfillmentOrder] = await fulfillmentOrdersOf(fixture.orderId);
        expect(fulfillmentOrder.status).toBe('closed');
        expect(
            fulfillmentOrder.lines.find(({ productId }) => productId === String(fixture.mug._id))
        ).toMatchObject({
            canceledQuantity: 1,
            shippedQuantity: 0
        });
        const stored = await readOrder(fixture.orderId);
        expect(stored?.status).toBe(OrderStatus.shipped);
        expect(stored?.fulfillment).toMatchObject({ remaining: 0, undelivered: 1 });
    });

    it('makes the order shipped AND delivered in one go when every shipment had already arrived, counting the window from the cancel', async () => {
        const fixture = await partlyShipped();
        await deliverEverything(fixture.orderId);
        const before = new Date();

        const cancellation = created(await buyerCancels(fixture));

        const stored = await readOrder(fixture.orderId);
        expect(stored?.status).toBe(OrderStatus.delivered);
        expect(stored?.withdrawUntil?.getTime()).toBeGreaterThanOrEqual(
            withdrawUntilFrom(before, 30).getTime()
        );
        expect(cancellation.closedAt).toBeInstanceOf(Date);
    });

    it('is refused when the reason is not a withdrawal, when it names lines, and when it names no fulfillment order', async () => {
        const fixture = await partlyShipped();
        const buyer = asCustomer(fixture.user.id);
        const base = {
            orderId: fixture.orderId,
            kind: 'cancellation' as const,
            fulfillmentOrderId: fixture.fulfillmentOrderId
        };

        const defective = await returnService.createReturn(
            { ...base, reason: 'defective' },
            buyer,
            testCallerContext
        );
        const withLines = await returnService.createReturn(
            {
                ...base,
                reason: 'withdrawal',
                lines: [{ productId: String(fixture.mug._id), quantity: 1 }]
            },
            buyer,
            testCallerContext
        );
        const none = await returnService.createReturn(
            { orderId: fixture.orderId, reason: 'withdrawal', kind: 'cancellation' },
            buyer,
            testCallerContext
        );
        const goodsReturnNamingOne = await returnService.createReturn(
            {
                orderId: fixture.orderId,
                reason: 'withdrawal',
                fulfillmentOrderId: fixture.fulfillmentOrderId
            },
            buyer,
            testCallerContext
        );

        for (const outcome of [defective, withLines, none, goodsReturnNamingOne]) {
            expect(outcome.success).toBe(false);
            expect(!outcome.success && outcome.errors[0].code).toBe('RETURN_CANCELLATION_INVALID');
        }
        expect(await returnRepository.findByOrderId(fixture.orderId)).toEqual([]);
    });

    it('answers 409 when nothing has shipped yet — that order is canceled whole instead', async () => {
        customers += 1;
        const user = await createUser({ email: `cancel-${customers}@example.com` });
        const product = await createProduct({ price: '10.00' });
        const order = await createOrder(user, [toOrderItem(product, 1)], {
            status: OrderStatus.processing
        });
        const [fulfillmentOrder] = await fulfillmentOrdersOf(String(order._id));

        const outcome = await returnService.createReturn(
            {
                orderId: String(order._id),
                reason: 'withdrawal',
                kind: 'cancellation',
                fulfillmentOrderId: String(fulfillmentOrder._id)
            },
            asCustomer(user.id),
            callerContextAs('customer', user.id)
        );

        expect(!outcome.success && outcome.errors[0].code).toBe('RETURN_NOTHING_TO_CANCEL');
    });

    it('answers 409 the second time: there is no remainder left to cancel', async () => {
        const fixture = await partlyShipped();
        await buyerCancels(fixture);

        const again = await buyerCancels(fixture);

        expect(!again.success && again.errors[0].code).toBe('RETURN_NOTHING_TO_CANCEL');
        expect(await refundsOf(fixture.orderId)).toHaveLength(1);
    });

    it('answers 409 once the withdrawal window has closed, and writes nothing', async () => {
        const fixture = await partlyShipped();
        await setWithdrawUntil(fixture.orderId, new Date(Date.now() - 86_400_000 - 1000));

        const outcome = await buyerCancels(fixture);

        expect(!outcome.success && outcome.errors[0].code).toBe('RETURN_WINDOW_CLOSED');
        expect(await returnRepository.findByOrderId(fixture.orderId)).toEqual([]);
    });

    it('still takes the cancel on the silent grace day after the announced last day', async () => {
        const fixture = await partlyShipped();
        await setWithdrawUntil(fixture.orderId, new Date(Date.now() - 3_600_000));

        const outcome = await buyerCancels(fixture);

        expect(outcome.success).toBe(true);
    });

    it('lets exactly one of two parallel cancels through', async () => {
        const fixture = await partlyShipped();

        const outcomes = await Promise.all([buyerCancels(fixture), buyerCancels(fixture)]);

        expect(outcomes.filter(({ success }) => success)).toHaveLength(1);
        expect(await refundsOf(fixture.orderId)).toHaveLength(1);
        expect(await countersOf(fixture.mug._id)).toMatchObject({ reserved: 0 });
    });

    it('is not another buyer’s to make', async () => {
        const fixture = await partlyShipped();
        const stranger = await createUser({ email: 'stranger-cancel@example.com' });

        const outcome = await returnService.createReturn(
            {
                orderId: fixture.orderId,
                reason: 'withdrawal',
                kind: 'cancellation',
                fulfillmentOrderId: fixture.fulfillmentOrderId
            },
            asCustomer(stranger.id),
            callerContextAs('customer', stranger.id)
        );

        // Scoped to what the caller may read: a stranger is told the order does not exist.
        expect(asReject(outcome).status).toBe(404);
        expect(await refundsOf(fixture.orderId)).toEqual([]);
    });

    it('refuses goods Art. 16 excludes — an engraved mug that has not shipped is the shop’s to keep', async () => {
        const fixture = await partlyShipped({ noWithdrawal: true });
        // The mug has its own fulfillment order, numbered after the shirts that shipped.
        const [, mugGroup] = await fulfillmentOrdersOf(fixture.orderId);

        const outcome = await buyerCancels({
            ...fixture,
            fulfillmentOrderId: String(mugGroup._id)
        });

        expect(!outcome.success && outcome.errors[0].code).toBe('RETURN_LINES_INVALID');
        expect(await refundsOf(fixture.orderId)).toEqual([]);
        expect(await returnRepository.findByOrderId(fixture.orderId)).toEqual([]);
        expect(await countersOf(fixture.mug._id)).toMatchObject({ reserved: 1 });
    });

    it('rolls the lines, the units and the Return back together when the write fails', async () => {
        const fixture = await partlyShipped();
        jest.spyOn(returnRepository, 'create').mockRejectedValueOnce(new Error('disk full'));

        await expect(buyerCancels(fixture)).rejects.toThrow('disk full');

        const [fulfillmentOrder] = await fulfillmentOrdersOf(fixture.orderId);
        expect(fulfillmentOrder.status).toBe('in_progress');
        expect(await countersOf(fixture.mug._id)).toMatchObject({ reserved: 1 });
        expect(await returnRepository.findByOrderId(fixture.orderId)).toEqual([]);
        expect(await refundsOf(fixture.orderId)).toEqual([]);
    });

    it('rolls the cancellation back when its refund cannot be recorded', async () => {
        const fixture = await partlyShipped();
        jest.spyOn(paymentService, 'openReturnRefund').mockRejectedValueOnce(
            new Error('no ledger')
        );

        await expect(buyerCancels(fixture)).rejects.toThrow('no ledger');

        const [fulfillmentOrder] = await fulfillmentOrdersOf(fixture.orderId);
        expect(fulfillmentOrder.status).toBe('in_progress');
        expect(await returnRepository.findByOrderId(fixture.orderId)).toEqual([]);
        expect(await refundsOf(fixture.orderId)).toEqual([]);
    });

    it('commits the refund record with the closed Return, and leaves a refused send to the sweep', () =>
        withEnvironmentOverrides({ NODE_PAYMENT_REFUND_RETRY_MINUTES: '0' }, async () => {
            const fixture = await partlyShipped();
            jest.spyOn(fakePaymentProvider, 'refund').mockRejectedValueOnce(new Error('down'));

            const canceled = created(await buyerCancels(fixture));

            expect(canceled.status).toBe('closed');
            const before = await paymentService.getForOrder(fixture.orderId, asAdmin());
            expect(before.success && before.data.refunds[0]).toMatchObject({
                status: 'failed',
                returnId: String(canceled._id)
            });
            await paymentService.retryOpenRefunds();
            expect(await refundsOf(fixture.orderId)).toEqual([
                { reason: 'cancellation', amount: '10.00' }
            ]);
        }));
});

/** A staff request to cancel the remainder, with the caller's role. */
const staffCancels = (fixture: Fixture, role: 'moderator' | 'warehouse') =>
    returnService.createReturn(
        {
            orderId: fixture.orderId,
            reason: 'other',
            kind: 'cancellation',
            fulfillmentOrderId: fixture.fulfillmentOrderId
        },
        role === 'moderator' ? asModerator() : asRole('warehouse'),
        callerContextAs(role)
    );

/** The shirts' group and the mug's, in that order, of an order whose mug is made to order. */
const bespokeOrder = async (status: OrderStatus) => {
    const fixture = await paidMixed({ noWithdrawal: true }, status);
    const [shirts, mug] = await fulfillmentOrdersOf(fixture.orderId);
    return { ...fixture, shirtsGroup: String(shirts._id), mugGroup: String(mug._id) };
};

/** The buyer's request to cancel one group of an order. */
const cancelGroup = (
    fixture: { orderId: string; user: { id: string } },
    fulfillmentOrderId: string
) =>
    returnService.createReturn(
        {
            orderId: fixture.orderId,
            reason: 'withdrawal',
            kind: 'cancellation',
            fulfillmentOrderId
        },
        asCustomer(fixture.user.id),
        callerContextAs('customer', fixture.user.id)
    );

/** A paid order of two shirts and a made-to-order mug, nothing shipped, then withdrawn from. */
const withdrawsFrom = async (status: OrderStatus) => {
    const fixture = await paidMixed({ noWithdrawal: true }, status);
    // The fulfillment orders are made on first read here, as the paid event would make them.
    await fulfillmentOrdersOf(fixture.orderId);
    const outcome = await returnService.createReturn(
        { orderId: fixture.orderId, reason: 'withdrawal' },
        asCustomer(fixture.user.id),
        callerContextAs('customer', fixture.user.id)
    );
    return { fixture, outcome };
};

describe('cancelling one fulfillment order before anything ships', () => {
    it('keeps made-to-order goods in a fulfillment order of their own', async () => {
        const fixture = await bespokeOrder(OrderStatus.paid);
        const groups = await fulfillmentOrdersOf(fixture.orderId);

        expect(groups.map(({ lines }) => lines.map(({ productId }) => productId))).toEqual([
            [String(fixture.shirt._id)],
            [String(fixture.mug._id)]
        ]);
    });

    it('cancels the ordinary group alone while the made-to-order one stays live', async () => {
        const fixture = await bespokeOrder(OrderStatus.processing);

        const cancellation = created(await cancelGroup(fixture, fixture.shirtsGroup));

        // Two shirts at 30.00; the delivery stays with the order, which still has the mug to send.
        expect(cancellation).toMatchObject({ status: 'closed', kind: 'cancellation' });
        expect(cancellation.refundAmount).toBe('60.00');
        expect(await refundsOf(fixture.orderId)).toEqual([
            { reason: 'cancellation', amount: '60.00' }
        ]);
        const stored = await readOrder(fixture.orderId);
        expect(stored?.status).toBe(OrderStatus.processing);
        expect(await countersOf(fixture.shirt._id)).toMatchObject({ reserved: 0, available: 10 });
        expect(await countersOf(fixture.mug._id)).toMatchObject({ reserved: 1 });
    });

    it('lets the buyer cancel the made-to-order group while the order is only paid', async () => {
        const fixture = await bespokeOrder(OrderStatus.paid);

        const cancellation = created(await cancelGroup(fixture, fixture.mugGroup));

        expect(cancellation.refundAmount).toBe('10.00');
    });

    it('refuses the made-to-order group once the shop has started on the order', async () => {
        const fixture = await bespokeOrder(OrderStatus.processing);

        const outcome = await cancelGroup(fixture, fixture.mugGroup);

        expect(!outcome.success && outcome.errors[0].code).toBe('RETURN_LINES_INVALID');
        expect(await refundsOf(fixture.orderId)).toEqual([]);
    });

    it('does not cancel the last live group alone: that is the whole order', async () => {
        const fixture = await paidMixed({}, OrderStatus.processing);
        const [only] = await fulfillmentOrdersOf(fixture.orderId);

        const outcome = await cancelGroup(fixture, String(only._id));

        expect(!outcome.success && outcome.errors[0].code).toBe('RETURN_NOTHING_TO_CANCEL');
        expect(await refundsOf(fixture.orderId)).toEqual([]);
    });

    it('offers each live group to cancel only while another keeps something to ship', async () => {
        const split = await bespokeOrder(OrderStatus.processing);
        const whole = await paidMixed({}, OrderStatus.processing);

        const offeredSplit = await returnService.getReturnOptions(
            split.orderId,
            asCustomer(split.user.id)
        );
        const offeredWhole = await returnService.getReturnOptions(
            whole.orderId,
            asCustomer(whole.user.id)
        );

        expect(offeredSplit.success && offeredSplit.data.cancelable).toHaveLength(2);
        expect(offeredWhole.success && offeredWhole.data.cancelable).toEqual([]);
    });
});

describe('withdrawing from an order that holds made-to-order goods', () => {
    it('cancels the whole order, the mug included, while the shop has not started on it', async () => {
        const { fixture, outcome } = await withdrawsFrom(OrderStatus.paid);

        expect(outcome.success).toBe(true);
        const stored = await readOrder(fixture.orderId);
        expect(stored?.status).toBe(OrderStatus.canceled);
    });

    it('cancels only the eligible groups once the order is processing: the mug stays', async () => {
        const { fixture, outcome } = await withdrawsFrom(OrderStatus.processing);

        expect(outcome.success).toBe(true);
        const stored = await readOrder(fixture.orderId);
        expect(stored?.status).toBe(OrderStatus.processing);
        expect(await refundsOf(fixture.orderId)).toEqual([
            { reason: 'cancellation', amount: '60.00' }
        ]);
        const groups = await fulfillmentOrdersOf(fixture.orderId);
        expect(groups.map(({ status }) => status)).toEqual(['canceled', 'open']);
    });

    it('answers a second withdrawal with nothing left to cancel', async () => {
        const { fixture } = await withdrawsFrom(OrderStatus.processing);

        const again = await returnService.createReturn(
            { orderId: fixture.orderId, reason: 'withdrawal' },
            asCustomer(fixture.user.id),
            callerContextAs('customer', fixture.user.id)
        );

        expect(!again.success && again.errors[0].code).toBe('RETURN_NOTHING_TO_CANCEL');
    });
});

describe('the order timeline of a canceled remainder', () => {
    it('says the remainder was canceled, and leaves the return rows to the returns it is not', async () => {
        const fixture = await partlyShipped();

        created(await buyerCancels(fixture));

        const rows = await timelineOf(fixture.orderId);
        expect(rows.map(({ type }) => type)).toContain('remainder_canceled');
        expect(rows.find(({ type }) => type === 'remainder_canceled')?.data).toEqual({
            fulfillmentOrderId: fixture.fulfillmentOrderId
        });
        expect(rows.map(({ type }) => type)).not.toContain('return_requested');
    });

    it('names the buyer who canceled their own remainder', async () => {
        const fixture = await partlyShipped();

        created(await buyerCancels(fixture));

        const rows = await timelineOf(fixture.orderId);
        expect(rows.find(({ type }) => type === 'remainder_canceled')?.actor).toBe(fixture.user.id);
    });

    it('names the staff member who canceled it, and the same one on the delivery it completes', async () => {
        const fixture = await partlyShipped();
        await deliverEverything(fixture.orderId);

        created(
            await returnService.createReturn(
                {
                    orderId: fixture.orderId,
                    reason: 'other',
                    kind: 'cancellation',
                    fulfillmentOrderId: fixture.fulfillmentOrderId
                },
                asModerator(),
                callerContextAs('moderator', 'moderator-7')
            )
        );

        const rows = await timelineOf(fixture.orderId);
        expect(rows.find(({ type }) => type === 'remainder_canceled')?.actor).toBe('moderator-7');
        // The cancel completed the order in the same transaction: that move is theirs too.
        expect(rows.find(({ type }) => type === 'delivered')?.actor).toBe('moderator-7');
    });
});

describe('staff cancelling what has not shipped', () => {
    it('needs the refund key — a moderator holds it', async () => {
        const fixture = await partlyShipped();

        const cancellation = created(await staffCancels(fixture, 'moderator'));

        expect(cancellation).toMatchObject({
            kind: 'cancellation',
            status: 'closed',
            refundAmount: '10.00'
        });
        expect(await refundsOf(fixture.orderId)).toEqual([
            { reason: 'cancellation', amount: '10.00' }
        ]);
    });

    it('acknowledges the buyer’s cancel but sends no returns notice for staff’s', async () => {
        const buyerSide = await partlyShipped();
        const staffSide = await partlyShipped();
        mockEnqueueEmail.mockClear();

        await staffCancels(staffSide, 'moderator');
        await settleOutboxNudges();
        const afterStaff = returnNotices();
        await buyerCancels(buyerSide);
        await settleOutboxNudges();

        expect(afterStaff).toEqual([]);
        expect(returnNotices()).toHaveLength(1);
    });

    it('is refused to a caller without it — the warehouse may receive goods, not decide a refund', async () => {
        const fixture = await partlyShipped();
        const audited: AuditEntry[] = [];
        registerAuditSink((entry) => audited.push(entry));

        const outcome = await staffCancels(fixture, 'warehouse');

        expect(!outcome.success && outcome.status).toBe(403);
        expect(audited).toEqual([
            expect.objectContaining({
                action: 'security.forbidden',
                outcome: 'failure',
                targetType: 'order',
                targetId: fixture.orderId,
                metadata: { reason: 'missing_permission', permission: 'create:Refund' }
            })
        ]);
        expect(await refundsOf(fixture.orderId)).toEqual([]);
        expect(await fulfillmentOrdersOf(fixture.orderId).then(([first]) => first.status)).toBe(
            'in_progress'
        );
    });

    /**
     * The buyer's withdrawal can be recorded by staff, but only with the day the buyer stated it and
     * the channel: without them the request is refused, so a legal record is never written blind.
     */
    it('refuses staff naming withdrawal without the stated date and channel, and writes nothing', async () => {
        const fixture = await partlyShipped();

        const outcome = await returnService.createReturn(
            {
                orderId: fixture.orderId,
                reason: 'withdrawal',
                kind: 'cancellation',
                fulfillmentOrderId: fixture.fulfillmentOrderId
            },
            asModerator(),
            callerContextAs('moderator')
        );

        expect(asReject(outcome)).toMatchObject({ status: 422 });
        expect(asReject(outcome).errors[0]).toMatchObject({
            code: 'RETURN_STATEMENT_INVALID',
            details: { field: 'requestedAt' }
        });
        expect(await fulfillmentOrdersOf(fixture.orderId).then(([first]) => first.status)).toBe(
            'in_progress'
        );
        expect(await returnRepository.findByOrderId(fixture.orderId)).toEqual([]);
        expect(await refundsOf(fixture.orderId)).toEqual([]);
    });

    it('records a withdrawal the buyer stated by phone, judged on the day it was stated', async () => {
        const fixture = await partlyShipped({}, 30);
        // Closed today, but open on the day the buyer phoned.
        await setWithdrawUntil(fixture.orderId, new Date(Date.now() - 5 * 86_400_000));
        const stated = new Date(Date.now() - 8 * 86_400_000);

        const outcome = await returnService.createReturn(
            {
                orderId: fixture.orderId,
                reason: 'withdrawal',
                kind: 'cancellation',
                fulfillmentOrderId: fixture.fulfillmentOrderId,
                requestedAt: stated,
                statedVia: 'phone'
            },
            asModerator(),
            callerContextAs('moderator')
        );

        expect(created(outcome)).toMatchObject({
            reason: 'withdrawal',
            status: 'closed',
            statedVia: 'phone',
            openedBy: 'staff'
        });
        expect(created(outcome).requestedAt.getTime()).toBe(stated.getTime());
    });

    it('refuses a stated withdrawal that was already late on the day it was sent', async () => {
        const fixture = await partlyShipped({}, 30);
        await setWithdrawUntil(fixture.orderId, new Date(Date.now() - 10 * 86_400_000));

        const outcome = await returnService.createReturn(
            {
                orderId: fixture.orderId,
                reason: 'withdrawal',
                kind: 'cancellation',
                fulfillmentOrderId: fixture.fulfillmentOrderId,
                requestedAt: new Date(Date.now() - 2 * 86_400_000),
                statedVia: 'email'
            },
            asModerator(),
            callerContextAs('moderator')
        );

        expect(asReject(outcome).errors[0].code).toBe('RETURN_WINDOW_CLOSED');
        expect(await returnRepository.findByOrderId(fixture.orderId)).toEqual([]);
    });

    it('refuses a date on a staff cancel for their own reason', async () => {
        const fixture = await partlyShipped();

        const outcome = await returnService.createReturn(
            {
                orderId: fixture.orderId,
                reason: 'other',
                kind: 'cancellation',
                fulfillmentOrderId: fixture.fulfillmentOrderId,
                requestedAt: new Date()
            },
            asModerator(),
            callerContextAs('moderator')
        );

        expect(asReject(outcome).errors[0].code).toBe('RETURN_STATEMENT_INVALID');
    });

    it('asks the key before the reason: a warehouse naming withdrawal is told 403, not 422', async () => {
        const fixture = await partlyShipped();

        const outcome = await returnService.createReturn(
            {
                orderId: fixture.orderId,
                reason: 'withdrawal',
                kind: 'cancellation',
                fulfillmentOrderId: fixture.fulfillmentOrderId
            },
            asRole('warehouse'),
            callerContextAs('warehouse')
        );

        expect(asReject(outcome).status).toBe(403);
    });

    it('answers a staff member’s own order as its buyer: withdrawal works, any other reason is refused', async () => {
        const fixture = await partlyShipped();
        const asBuyingModerator = asRole('moderator', fixture.user.id);
        const base = {
            orderId: fixture.orderId,
            kind: 'cancellation' as const,
            fulfillmentOrderId: fixture.fulfillmentOrderId
        };

        const other = await returnService.createReturn(
            { ...base, reason: 'other' },
            asBuyingModerator,
            callerContextAs('moderator')
        );
        const withdrawal = await returnService.createReturn(
            { ...base, reason: 'withdrawal' },
            asBuyingModerator,
            callerContextAs('moderator')
        );

        expect(asReject(other).errors[0].code).toBe('RETURN_CANCELLATION_INVALID');
        expect(created(withdrawal)).toMatchObject({ reason: 'withdrawal', status: 'closed' });
        expect(
            await fulfillmentOrdersOf(fixture.orderId).then(([first]) => first.cancelReason)
        ).toBe('buyer');
    });

    it('answers a stranger’s order 404 to staff who cannot read orders, not 409 or 403', async () => {
        const fixture = await partlyShipped();

        const outcome = await returnService.createReturn(
            {
                orderId: fixture.orderId,
                reason: 'other',
                kind: 'cancellation',
                fulfillmentOrderId: fixture.fulfillmentOrderId
            },
            asRole('customer', 'someone-else'),
            testCallerContext
        );

        expect(asReject(outcome).status).toBe(404);
    });

    it('is allowed on an administrator’s order too: nothing ranks, the refund key is the whole rule', async () => {
        const fixture = await partlyShipped();
        await seedMembership(fixture.user.id, DEPLOYMENT_TENANT_ID, 'tenant', 'admin');

        const cancellation = created(await staffCancels(fixture, 'moderator'));

        expect(cancellation).toMatchObject({ kind: 'cancellation', status: 'closed' });
        expect(await refundsOf(fixture.orderId)).toEqual([
            { reason: 'cancellation', amount: '10.00' }
        ]);
    });
});

describe('the delivery, across several cancels and returns', () => {
    it('is refunded by the cancel that takes the last unit, all of it — after the goods came back', async () => {
        const fixture = await partlyShipped();
        const returned = await returnShippedGoods(fixture);
        // The shirts are back but the mug is still out of reach of the count: no delivery yet.
        expect(returned.refundAmount).toBe('60.00');

        const cancellation = created(await buyerCancels(fixture));

        // 10.00 of mug and all 5.00 of delivery: nothing was delivered for the canceled unit.
        expect(cancellation.refundAmount).toBe('15.00');
        expect(
            await refundsOf(fixture.orderId).then((all) => all.map(({ amount }) => amount))
        ).toEqual(['60.00', '15.00']);
    });

    it('is refunded by the return that takes the last unit, by that return’s own rule — after the cancel', async () => {
        const fixture = await partlyShipped();
        const cancellation = created(await buyerCancels(fixture));
        expect(cancellation.refundAmount).toBe('10.00');

        const returned = await returnShippedGoods(fixture);

        // A withdrawal gets back the delivery paid up to the cheapest standard delivery: 5.00.
        expect(returned.refundAmount).toBe('65.00');
        expect(
            await refundsOf(fixture.orderId).then((all) => all.map(({ amount }) => amount))
        ).toEqual(['10.00', '65.00']);
    });

    it('is refunded once, however the last two are ordered: the payment ends exactly refunded', async () => {
        const fixture = await partlyShipped();
        await buyerCancels(fixture);
        await returnShippedGoods(fixture, 'defective');

        const refunds = await refundsOf(fixture.orderId);
        const result = await paymentService.getForOrder(fixture.orderId, asAdmin());

        // Faulty goods: the delivery goes back whole, 5.00 — once, on the return that closed the order.
        expect(refunds.map(({ amount }) => amount)).toEqual(['10.00', '65.00']);
        expect(result.success && result.data.status).toBe('succeeded');
    });

    it('is refunded by exactly one of a cancel and a receipt that run at the same time', async () => {
        const fixture = await partlyShipped();

        await Promise.all([buyerCancels(fixture), returnShippedGoods(fixture)]);

        /**
         * Whichever path was last took the delivery: 60.00 + 15.00, or 10.00 + 65.00. Both taking
         * it would refund 80.00 and neither 70.00, so the sum alone tells the three apart.
         */
        const amounts = await refundsOf(fixture.orderId).then((all) =>
            all.map(({ amount }) => amount).toSorted()
        );
        expect([
            ['15.00', '60.00'],
            ['10.00', '65.00']
        ]).toContainEqual(amounts);
        const result = await paymentService.getForOrder(fixture.orderId, asAdmin());
        expect(result.success && result.data.status).toBe('succeeded');
    });

    it('reads the order as returned once what could come back has, a cancel taking the rest out of the count', async () => {
        const fixture = await partlyShipped();
        await buyerCancels(fixture);

        await returnShippedGoods(fixture);

        const stored = await readOrder(fixture.orderId);
        expect(stored?.returnStatus).toBe('returned');
    });
});

describe('a cancellation whose refund the provider refuses', () => {
    it('stays closed, leaves the refund failed, and the payment sweep completes it', () =>
        withEnvironmentOverrides({ NODE_PAYMENT_REFUND_RETRY_MINUTES: '0' }, async () => {
            const fixture = await partlyShipped();
            jest.spyOn(fakePaymentProvider, 'refund').mockRejectedValueOnce(new Error('down'));

            const cancellation = created(await buyerCancels(fixture));

            expect(cancellation.status).toBe('closed');
            const before = await paymentService.getForOrder(fixture.orderId, asAdmin());
            expect(before.success && before.data.refunds[0]).toMatchObject({
                status: 'failed',
                reason: 'cancellation',
                returnId: String(cancellation._id)
            });

            await paymentService.retryOpenRefunds();

            const after = await paymentService.getForOrder(fixture.orderId, asAdmin());
            expect(after.success && after.data.refunds[0].status).toBe('succeeded');
            expect(
                await returnRepository.findById(String(cancellation._id)).then((one) => one?.status)
            ).toBe('closed');
        }));
});

describe('GET /returns/options', () => {
    it('quotes what is returnable and what a cancel would refund — and that is what the cancel then refunds', async () => {
        const fixture = await partlyShipped();
        const buyer = asCustomer(fixture.user.id);

        const options = await returnService.getReturnOptions(fixture.orderId, buyer);

        expect(options.success && options.data).toMatchObject({
            orderId: fixture.orderId,
            currency: 'EUR',
            returnable: [{ productId: String(fixture.shirt._id), title: 'Shirt', quantity: 2 }],
            cancelable: [
                {
                    fulfillmentOrderId: fixture.fulfillmentOrderId,
                    number: 1,
                    lines: [{ productId: String(fixture.mug._id), title: 'Mug', quantity: 1 }],
                    refundAmount: '10.00',
                    shippingRefund: '0.00'
                }
            ]
        });
        const quoted = options.success ? options.data.cancelable[0].refundAmount : -1;
        const cancellation = created(await buyerCancels(fixture));
        expect(cancellation.refundAmount).toBe(quoted);
    });

    it('adds the delivery to the quote once the goods have come back, and offers nothing left to return', async () => {
        const fixture = await partlyShipped();
        await returnShippedGoods(fixture);

        const options = await returnService.getReturnOptions(
            fixture.orderId,
            asCustomer(fixture.user.id)
        );

        expect(options.success && options.data.returnable).toEqual([]);
        expect(options.success && options.data.cancelable[0]).toMatchObject({
            refundAmount: '15.00',
            shippingRefund: '5.00'
        });
    });

    it('offers nothing to cancel while nothing has shipped, nothing to return, and nothing at all to a stranger', async () => {
        customers += 1;
        const user = await createUser({ email: `cancel-${customers}@example.com` });
        const stranger = await createUser({ email: 'stranger-options@example.com' });
        const product = await createProduct({ price: '10.00' });
        const order = await createOrder(user, [toOrderItem(product, 1)], {
            status: OrderStatus.processing
        });
        await fulfillmentOrdersOf(String(order._id));

        const own = await returnService.getReturnOptions(String(order._id), asCustomer(user.id));
        const other = await returnService.getReturnOptions(
            String(order._id),
            asCustomer(stranger.id)
        );

        expect(own.success && own.data).toMatchObject({ returnable: [], cancelable: [] });
        expect(asReject(other).status).toBe(404);
    });

    // `cancel` is the door's own rule, asked for this caller: the button never offers a refusal.
    it('says per caller whether the cancel is theirs: the buyer, staff with the key, and not staff without it', async () => {
        const fixture = await partlyShipped();
        const cancelFor = async (caller: Parameters<typeof returnService.getReturnOptions>[1]) => {
            const options = await returnService.getReturnOptions(fixture.orderId, caller);
            return options.success ? options.data.cancelable.map(({ cancel }) => cancel) : [];
        };

        expect(await cancelFor(asCustomer(fixture.user.id))).toEqual([true]);
        expect(await cancelFor(asModerator())).toEqual([true]);
        expect(await cancelFor(asRole('warehouse'))).toEqual([false]);
    });

    it('says the buyer may not cancel once the window has closed, or when the goods are excluded', async () => {
        const closed = await partlyShipped();
        await setWithdrawUntil(closed.orderId, new Date(Date.now() - 86_400_000 - 1000));
        const excluded = await partlyShipped({ noWithdrawal: true });

        const afterWindow = await returnService.getReturnOptions(
            closed.orderId,
            asCustomer(closed.user.id)
        );
        const engraved = await returnService.getReturnOptions(
            excluded.orderId,
            asCustomer(excluded.user.id)
        );

        expect(afterWindow.success && afterWindow.data.cancelable[0].cancel).toBe(false);
        expect(engraved.success && engraved.data.cancelable[0].cancel).toBe(false);
    });

    it('lets staff who read returns see any order’s', async () => {
        const fixture = await partlyShipped();

        const options = await returnService.getReturnOptions(fixture.orderId, asAdmin());

        expect(options.success && options.data.cancelable).toHaveLength(1);
    });
});

/** The outcome when the shipment beat the withdrawal: a return of what left. */
const SHIPMENT_FIRST = {
    order: OrderStatus.shipped,
    shipped: true,
    withdrawn: true,
    shipments: 1,
    returns: [{ kind: 'return', status: 'approved', lines: 1 }]
};

/** The outcome when the withdrawal beat the shipment: a cancel, closed at birth, nothing shipped. */
const WITHDRAWAL_FIRST = {
    order: OrderStatus.canceled,
    shipped: false,
    withdrawn: true,
    shipments: 0,
    returns: [{ kind: 'return', status: 'closed', lines: 0 }]
};

describe('returning goods that shipped in part', () => {
    it('lets a return take only as many units as have shipped, and no more', async () => {
        customers += 1;
        const user = await createUser({ email: `cancel-${customers}@example.com` });
        const shirt = await createProduct({ title: 'Shirt', price: '30.00' });
        const order = await createOrder(user, [toOrderItem(shirt, 2)], {
            status: OrderStatus.processing
        });
        const orderId = String(order._id);
        const [fulfillmentOrder] = await fulfillmentOrdersOf(orderId);
        await deliveryService.shipFulfillmentOrder(
            String(fulfillmentOrder._id),
            { lines: [{ productId: String(shirt._id), quantity: 1 }] },
            asAdmin(),
            callerContextAs('admin')
        );
        const buyer = asCustomer(user.id);

        const tooMany = await returnService.createReturn(
            {
                orderId,
                reason: 'defective',
                lines: [{ productId: String(shirt._id), quantity: 2 }]
            },
            buyer,
            testCallerContext
        );
        const one = await returnService.createReturn(
            {
                orderId,
                reason: 'defective',
                lines: [{ productId: String(shirt._id), quantity: 1 }]
            },
            buyer,
            testCallerContext
        );
        const again = await returnService.createReturn(
            {
                orderId,
                reason: 'defective',
                lines: [{ productId: String(shirt._id), quantity: 1 }]
            },
            buyer,
            testCallerContext
        );

        expect(!tooMany.success && tooMany.errors[0].code).toBe('RETURN_LINES_INVALID');
        expect(one.success).toBe(true);
        expect(!again.success && again.errors[0].code).toBe('RETURN_LINES_INVALID');
        expect(await shipmentsOf(orderId)).toHaveLength(1);
    });

    it('settles a withdrawal racing a shipment as one sequential order would: a return of what left, or a cancel with nothing shipped', async () => {
        customers += 1;
        const user = await createUser({ email: `cancel-${customers}@example.com` });
        const shirt = await createProduct({ title: 'Shirt', price: '30.00', onHand: 10 });
        const order = await createOrder(user, [toOrderItem(shirt, 1)], {
            status: OrderStatus.processing
        });
        const orderId = String(order._id);
        const [fulfillmentOrder] = await fulfillmentOrdersOf(orderId);

        const [shipped, withdrawn] = await Promise.all([
            deliveryService.shipFulfillmentOrder(
                String(fulfillmentOrder._id),
                {},
                asAdmin(),
                callerContextAs('admin')
            ),
            returnService.createReturn(
                { orderId, reason: 'withdrawal' },
                asCustomer(user.id),
                callerContextAs('customer', user.id)
            )
        ]);

        const stored = await readOrder(orderId);
        const returns = await returnRepository.findByOrderId(orderId);
        const shipments = await shipmentsOf(orderId);
        const observed = {
            order: stored?.status,
            shipped: shipped.success,
            withdrawn: withdrawn.success,
            shipments: shipments.length,
            returns: returns.map(({ kind, status, lines }) => ({
                kind,
                status,
                lines: lines.length
            }))
        };

        // One assertion over the whole outcome: a hybrid (shipped and canceled) matches neither.
        expect(observed).toEqual(
            observed.order === OrderStatus.shipped ? SHIPMENT_FIRST : WITHDRAWAL_FIRST
        );
    });
});

/**
 * A paid, partly shipped order: a shirt in stock (shipped) and a preorder product whose paid
 * fulfillment order waits `on_hold` for stock. The preorder is the remainder. With
 * `shipShirt: false` nothing ships: the shirt's fulfillment order stays open beside the waiting one.
 */
const shirtShippedPreorderWaiting = async ({ shipShirt = true } = {}) => {
    customers += 1;
    const user = await createUser({ email: `preorder-cancel-${customers}@example.com` });
    const shirt = await createProduct({ title: 'Shirt', price: '30.00', onHand: 10 });
    const game = await createProduct({
        title: 'Game',
        price: '10.00',
        onHand: 0,
        releaseDate: new Date(Date.now() + 30 * 86_400_000).toISOString()
    });
    const gameId = String(game._id);
    await inventoryService.setBackorderLimit(gameId, 5);
    const order = await createOrder(user, [toOrderItem(shirt, 1), toOrderItem(game, 2)], {
        shippingMethod: 'standard',
        shippingCost: '5.00'
    });
    const orderId = String(order._id);
    await inventoryService.reserveForOrder(orderId, [
        { productId: String(shirt._id), quantity: 1 },
        { productId: gameId, quantity: 2, kind: 'backorder' }
    ]);
    const intent = await paymentService.createIntent(orderId, asCustomer(user.id));
    if (!intent.success) throw new Error('intent refused');
    await paymentService.confirmPayment(
        intent.data.id,
        'pm_card_visa',
        asCustomer(user.id),
        callerContextAs('customer', user.id)
    );
    await forceOrderStatus(orderId, OrderStatus.processing);
    const all = await fulfillmentOrdersOf(orderId);
    const ordinary = all.find(({ status }) => status === 'open');
    const waiting = all.find(({ status }) => status === 'on_hold');
    if (!ordinary || !waiting) throw new Error('the order did not split');
    if (shipShirt) {
        const shipped = await deliveryService.shipFulfillmentOrder(
            String(ordinary._id),
            {},
            asAdmin(),
            callerContextAs('admin')
        );
        if (!shipped.success) throw new Error('ship refused');
    }
    return { user, game, orderId, fulfillmentOrderId: String(waiting._id) };
};

describe('cancelling a preorder that is still waiting for stock', () => {
    it('gives back the allowance, not shelf units, and refunds the preorder lines', async () => {
        const fixture = await shirtShippedPreorderWaiting();
        const gameId = String(fixture.game._id);

        const outcome = await returnService.createReturn(
            {
                orderId: fixture.orderId,
                reason: 'withdrawal',
                kind: 'cancellation',
                fulfillmentOrderId: fixture.fulfillmentOrderId
            },
            asCustomer(fixture.user.id),
            callerContextAs('customer', fixture.user.id)
        );

        const cancellation = created(outcome);
        expect(cancellation.refundAmount).toBe('20.00');
        const board = await inventoryService.listPreorders();
        expect(board.items).toMatchObject([{ productId: gameId, backordered: 0, left: 5 }]);
        expect(await countersOf(gameId)).toMatchObject({ onHand: 0, reserved: 0 });
    });
});
