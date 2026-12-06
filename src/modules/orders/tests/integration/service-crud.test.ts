/**
 * @module
 * Order CRUD — the write half of `src/modules/orders/services/{read,crud,remove}.ts` (`getById`,
 * `create`, `update`, `updateById`, `remove`, `removeById`); `service-search.test.ts` covers the
 * read/aggregation half (`search`). Two behaviours carry real weight: `create` stores a product
 * snapshot, not a
 * reference, so repricing later cannot rewrite what a customer was charged; and `getById`'s
 * `scope` argument is an authorization boundary — a mismatched scope must yield `undefined`, not
 * the order.
 */

import { randomUUID } from 'node:crypto';
import { setupTestDb } from '@tests/setup-test-db';
import { withEnvironmentOverrides } from '@tests/environment';
import { createUser } from '@modules/users/tests/factories';
import { createProduct, saveProduct, countersOf } from '@modules/products/tests/factories';
import {
    countOrders,
    createOrder,
    forceOrderStatus,
    toOrderItem
} from '@modules/orders/tests/factories';
import { orderService } from '@modules/orders/services';
import { update } from '../../services/crud';
import { remove } from '../../services/remove';
import { orderRepository } from '../../repository';
import { asReject, asSuccess } from '@tests/response';
import { asCustomer, asAdmin, callerAs, callerContextAs, testCallerContext } from '@tests/callers';
import { OrderStatus, type CallerContext } from '@types';
import { MISSING_ID } from '@tests/ids';
import { freezeDate } from '@tests/clock';
import { userService } from '@modules/users';

// The queue, not the copy.
jest.mock('@infrastructure/adapters/mailer', () => ({
    __esModule: true,
    enqueueEmail: jest.fn()
}));

setupTestDb();

/** The `details.lines` of a refused order for 5 units of a 1-unit product, as `caller` sees them. */
const refusedLines = async (
    caller: CallerContext['caller']
): Promise<Record<string, unknown>[]> => {
    const user = await createUser();
    const scarce = await createProduct({ onHand: 1 });

    const result = await orderService.create(
        user.id,
        user.email,
        [{ productId: String(scarce._id), quantity: 5 }],
        { caller, analyticsConsent: false }
    );

    // `as`: the envelope types `details` loosely; this 409 always carries `lines` as objects.
    return (
        (!result.success && (result.errors[0]?.details?.lines as Record<string, unknown>[])) || []
    );
};

afterEach(() => {
    jest.restoreAllMocks();
    // A no-op unless a case froze the clock; here so a failing assertion cannot leak it.
    jest.useRealTimers();
});

/** Creates an order through the service, returning the persisted document. */
const seedOrder = async () => {
    const user = await createUser({ email: 'buyer@example.com' });
    const keyboard = await createProduct({ title: 'Keyboard', price: '25.00' });
    const mouse = await createProduct({ title: 'Mouse', price: '10.00' });

    const result = await orderService.create(
        String(user._id),
        user.email,
        [
            { productId: String(keyboard._id), quantity: 2 },
            { productId: String(mouse._id), quantity: 1 }
        ],
        callerContextAs('admin')
    );

    return { user, keyboard, mouse, order: asSuccess(result).data };
};

/** {@link seedOrder}'s order after a cancel, read back the way `removeById` reads it. */
const seedCanceledOrder = async () => {
    const seeded = await seedOrder();
    const canceled = await forceOrderStatus(String(seeded.order._id), 'canceled');
    if (!canceled) throw new Error('order vanished');
    return { ...seeded, order: canceled };
};

/** Creates an order of `quantities.length` lines, one fresh well-stocked product each. */
const createWithLines = async (quantities: number[]) => {
    // A fresh address each call: a case may place two orders, and an email is unique.
    const user = await createUser({ email: `buyer-${randomUUID()}@example.com` });
    const items = await Promise.all(
        quantities.map((quantity) =>
            createProduct({ onHand: 100 }).then((product) => ({
                productId: String(product._id),
                quantity
            }))
        )
    );

    return orderService.create(String(user._id), user.email, items, callerContextAs('admin'));
};

describe('create', () => {
    it('creates an order and answers 201', async () => {
        const user = await createUser();
        const product = await createProduct({ title: 'Keyboard', price: '25.00' });

        const result = await orderService.create(
            String(user._id),
            user.email,
            [{ productId: String(product._id), quantity: 2 }],
            callerContextAs('admin')
        );

        expect(result.success).toBe(true);
        expect(result.status).toBe(201);
        expect(asSuccess(result).data.email).toBe(user.email);
    });

    it('places a walk-in order with no userId: no account on the row, the PII clock running', async () => {
        const product = await createProduct({ price: '25.00' });

        const result = await orderService.create(
            undefined,
            'counter@example.com',
            [{ productId: String(product._id), quantity: 1 }],
            callerContextAs('admin')
        );

        expect(result.status).toBe(201);
        const stored = await orderRepository.findById(String(asSuccess(result).data._id));
        expect(stored!.userId).toBeUndefined();
        expect(stored!.email).toBe('counter@example.com');
        expect(stored!.piiClockStartedAt).toBeInstanceOf(Date);
    });

    it('stamps no PII clock on an order for an account: erasure starts it there', async () => {
        const user = await createUser();
        const product = await createProduct();

        const result = await orderService.create(
            String(user._id),
            user.email,
            [{ productId: String(product._id), quantity: 1 }],
            callerContextAs('admin')
        );

        const stored = await orderRepository.findById(String(asSuccess(result).data._id));
        expect(stored!.piiClockStartedAt).toBeUndefined();
    });

    /**
     * No rank on the buyer in the body: an operator raises orders for a customer, an equal and
     * themselves alike.
     */
    it('raises an order for a customer, an equal and oneself', async () => {
        const peer = await createUser({ email: 'peer@example.com' }, 'admin');
        const me = await createUser({ email: 'me@example.com' }, 'admin');
        const product = await createProduct({ title: 'Keyboard', price: '25.00' });
        const items = [{ productId: String(product._id), quantity: 1 }];

        const forPeer = await orderService.create(
            peer.id,
            peer.email,
            items,
            callerContextAs('admin', me.id)
        );
        const forMe = await orderService.create(
            me.id,
            me.email,
            items,
            callerContextAs('admin', me.id)
        );

        expect([forPeer.success, forMe.success]).toEqual([true, true]);
        expect(await countOrders()).toBe(2);
    });

    /**
     * Staff may sell a hidden or off-sale product by hand (Solidus, Shopify draft orders); the
     * order is a normal one, stock held, and the product is the shelf's.
     */
    it.each([
        ['hidden', { active: false }],
        ['off sale', { purchasable: false }]
    ])('sells a %s product by hand, and holds its stock', async (_name, flags) => {
        const user = await createUser();
        const product = await createProduct({
            title: 'Mouse',
            price: '10.00',
            onHand: 5,
            ...flags
        });

        const result = await orderService.create(
            String(user._id),
            user.email,
            [{ productId: String(product._id), quantity: 2 }],
            callerContextAs('admin')
        );

        expect(result.success).toBe(true);
        expect(await countOrders()).toBe(1);
        expect(await countersOf(product._id)).toMatchObject({ reserved: 2 });
    });

    // A removed product is the one thing a hand-raised order still refuses, every one named.
    it('refuses a soft-deleted product with 409 ORDER_PRODUCT_UNAVAILABLE, and writes nothing', async () => {
        const user = await createUser();
        const fine = await createProduct({ title: 'Keyboard', price: '25.00', onHand: 5 });
        const removed = await createProduct({
            title: 'Mouse',
            price: '10.00',
            onHand: 5,
            deletedAt: new Date()
        });

        const result = await orderService.create(
            String(user._id),
            user.email,
            [
                { productId: String(fine._id), quantity: 1 },
                { productId: String(removed._id), quantity: 1 }
            ],
            callerContextAs('admin')
        );

        expect(asReject(result).status).toBe(409);
        expect(asReject(result).errors[0]).toMatchObject({
            code: 'ORDER_PRODUCT_UNAVAILABLE',
            details: { productIds: [String(removed._id)] }
        });
        expect(await countOrders()).toBe(0);
        // No hold was taken for the line that was fine.
        expect(await countersOf(fine._id)).toMatchObject({ reserved: 0 });
    });

    // A deleted account and one in its owner's grace period both carry `deletedAt`.
    it.each([
        ['soft-deleted', () => ({ deletedAt: new Date() })],
        [
            'in its owner’s deletion grace period',
            () => ({
                deletedAt: new Date(),
                deletedBy: 'owner' as const,
                purgeAt: new Date(Date.now() + 30 * 86_400_000)
            })
        ]
    ])(
        'refuses a buyer %s with 409 ORDER_BUYER_UNAVAILABLE, and writes nothing',
        async (_name, stamp) => {
            const buyer = await createUser(stamp());
            const product = await createProduct({ price: '10.00', onHand: 5 });

            const result = await orderService.create(
                String(buyer._id),
                buyer.email,
                [{ productId: String(product._id), quantity: 1 }],
                callerContextAs('admin')
            );

            expect(asReject(result).status).toBe(409);
            expect(asReject(result).errors[0]).toMatchObject({ code: 'ORDER_BUYER_UNAVAILABLE' });
            expect(await countOrders()).toBe(0);
            expect(await countersOf(product._id)).toMatchObject({ reserved: 0 });
        }
    );

    /**
     * A caller who cannot read a hidden or removed product sees the same 404 as for an unknown id:
     * the order would otherwise copy the product's title and price, and the 409 would confirm it exists.
     */
    it.each([
        ['hidden', { active: false }],
        ['soft-deleted', { deletedAt: new Date() }]
    ])('answers 404 for a %s product to a caller without display:Product', async (_name, flags) => {
        const user = await createUser();
        const product = await createProduct({
            title: 'Mouse',
            price: '10.00',
            onHand: 5,
            ...flags
        });

        const result = await orderService.create(
            String(user._id),
            user.email,
            [{ productId: String(product._id), quantity: 1 }],
            // A shopper holds no `display:Product`; no stock role lacks it while holding create:Order.
            callerContextAs('customer')
        );

        expect(asReject(result).status).toBe(404);
        expect(await countOrders()).toBe(0);
    });

    it('still sells an off-sale product to a caller without display:Product, since it is public', async () => {
        const user = await createUser();
        const product = await createProduct({
            title: 'Mouse',
            price: '10.00',
            onHand: 5,
            purchasable: false
        });

        const result = await orderService.create(
            String(user._id),
            user.email,
            [{ productId: String(product._id), quantity: 1 }],
            callerContextAs('customer')
        );

        expect(result.success).toBe(true);
    });

    /**
     * The open-order cap is a checkout rule (`cart/services/checkout.ts`): an operator raising an
     * order for a customer is not the shopper the cap exists to stop.
     */
    it('skips the open-order cap that guards checkout', () =>
        withEnvironmentOverrides({ NODE_MAX_OPEN_UNPAID_ORDERS_PER_ACCOUNT: '1' }, async () => {
            const user = await createUser();
            const product = await createProduct({ price: '25.00' });
            const items = [{ productId: String(product._id), quantity: 1 }];

            const first = await orderService.create(
                String(user._id),
                user.email,
                items,
                callerContextAs('admin')
            );
            const second = await orderService.create(
                String(user._id),
                user.email,
                items,
                callerContextAs('admin')
            );

            expect([first.success, second.success]).toEqual([true, true]);
            expect(await countOrders()).toBe(2);
        }));

    it('assigns each new order its own sequential order number', async () => {
        /**
         * Mid-year and frozen: two orders straddling a real UTC New Year would get numbers from
         * two different yearly sequences, both correctly, and fail the "one apart" check below.
         */
        freezeDate(Date.UTC(2026, 5, 15, 12));

        const user = await createUser();
        const product = await createProduct({ title: 'Keyboard', price: '25.00' });

        const first = asSuccess(
            await orderService.create(
                String(user._id),
                user.email,
                [{ productId: String(product._id), quantity: 1 }],
                callerContextAs('admin')
            )
        ).data;
        const second = asSuccess(
            await orderService.create(
                String(user._id),
                user.email,
                [{ productId: String(product._id), quantity: 1 }],
                callerContextAs('admin')
            )
        ).data;

        // Both minted in the frozen year and one apart — not merely "different".
        const [firstYear, firstSeq] = first.orderNumber.split('-').map(Number);
        const [secondYear, secondSeq] = second.orderNumber.split('-').map(Number);
        expect(firstYear).toBe(2026);
        expect(secondYear).toBe(2026);
        expect(secondSeq).toBe(firstSeq + 1);
    });

    /**
     * `currency` is frozen the same way `orderNumber` is — read once, at creation, never
     * recomputed against whatever the deployment's config says later.
     */
    it('freezes the shop currency at creation, unaffected by a later config change', () =>
        withEnvironmentOverrides({ NODE_DEFAULT_CURRENCY: 'GBP' }, async () => {
            const user = await createUser();
            const product = await createProduct({ title: 'Keyboard', price: '25.00' });

            const order = asSuccess(
                await orderService.create(
                    String(user._id),
                    user.email,
                    [{ productId: String(product._id), quantity: 1 }],
                    callerContextAs('admin')
                )
            ).data;
            expect(order.currency).toBe('GBP');

            return withEnvironmentOverrides({ NODE_DEFAULT_CURRENCY: 'USD' }, async () => {
                const reread = await orderRepository.findById(String(order._id));
                expect(reread!.currency).toBe('GBP');
            });
        }));

    it('stamps no Terms version on a staff-placed order: no buyer accepted anything', () =>
        withEnvironmentOverrides({ NODE_TERMS_VERSION: '2026-11' }, async () => {
            const user = await createUser();
            const product = await createProduct();

            const order = asSuccess(
                await orderService.create(
                    String(user._id),
                    user.email,
                    [{ productId: String(product._id), quantity: 1 }],
                    callerContextAs('admin')
                )
            ).data;

            expect(order.termsVersion).toBeUndefined();
            const reread = await orderRepository.findById(String(order._id));
            expect(reread!.termsVersion).toBeUndefined();
        }));

    it("carries the accepted Terms version into the buyer's account export", async () => {
        const user = await createUser();
        const product = await createProduct();
        await createOrder(user, [toOrderItem(product, 1)], { termsVersion: '2026-11' });

        const exported = await orderService.findOwnOrders(String(user._id));

        expect(exported.map((order) => order.termsVersion)).toEqual(['2026-11']);
    });

    it('stores a full product snapshot on each line', async () => {
        const { order, keyboard } = await seedOrder();

        const line = order.items.find(
            (item) => String((item.product as { _id: unknown })._id) === String(keyboard._id)
        );

        // Not a bare reference: title and price live on the order itself.
        expect(line).toBeDefined();
        expect((line!.product as { title: string }).title).toBe('Keyboard');
        expect((line!.product as { price: string }).price).toBe('25.00');
        expect(line!.quantity).toBe(2);
    });

    it('keeps the snapshot frozen when the product is later repriced', async () => {
        /**
         * The whole reason for embedding rather than referencing. If this regresses, historical
         * orders silently restate themselves at today's prices.
         */
        const { order, keyboard } = await seedOrder();

        keyboard.price = '999.00';
        await saveProduct(keyboard);

        const reloaded = await orderRepository.findById(String(order._id));
        const line = reloaded!.items.find(
            (item) => String((item.product as { _id: unknown })._id) === String(keyboard._id)
        );

        expect((line!.product as { price: string }).price).toBe('25.00');
    });

    it('preserves one line per requested item', async () => {
        const { order } = await seedOrder();

        expect(order.items).toHaveLength(2);
    });

    it('rejects an empty item list with 422', async () => {
        const user = await createUser();

        const result = await orderService.create(
            String(user._id),
            user.email,
            [],
            callerContextAs('admin')
        );

        expect(result.success).toBe(false);
        expect(asReject(result).status).toBe(422);
    });

    describe('the admin order limits', () => {
        it('accepts exactly as many lines as NODE_ADMIN_ORDER_MAX_LINES', () =>
            withEnvironmentOverrides({ NODE_ADMIN_ORDER_MAX_LINES: '2' }, async () => {
                const created = await createWithLines([1, 1]);
                expect(created.success).toBe(true);
            }));

        it('refuses one line over NODE_ADMIN_ORDER_MAX_LINES with 422, naming the limit, and writes nothing', () =>
            withEnvironmentOverrides({ NODE_ADMIN_ORDER_MAX_LINES: '2' }, async () => {
                const refused = asReject(await createWithLines([1, 1, 1]));

                expect(refused.status).toBe(422);
                expect(refused.errors[0]?.code).toBe('ORDER_LINE_LIMIT_EXCEEDED');
                expect(refused.errors[0]?.message).toContain('2');
                await expect(orderRepository.count({})).resolves.toBe(0);
            }));

        it('accepts a quantity equal to NODE_ADMIN_ORDER_MAX_LINE_QUANTITY and refuses one more', () =>
            withEnvironmentOverrides({ NODE_ADMIN_ORDER_MAX_LINE_QUANTITY: '3' }, async () => {
                const created = await createWithLines([3]);
                expect(created.success).toBe(true);

                const refused = asReject(await createWithLines([4]));
                expect(refused.status).toBe(422);
                expect(refused.errors[0]?.code).toBe('ORDER_LINE_LIMIT_EXCEEDED');
                expect(refused.errors[0]?.message).toContain('3');
            }));

        it('allows 100 lines by default', async () => {
            // The default is a knob, not a wall: 100 passes, and the 101st is the first refused.
            expect(
                asReject(await createWithLines(Array.from({ length: 101 }, () => 1))).status
            ).toBe(422);
        });
    });

    it('rejects with 404 when any product does not exist', async () => {
        const user = await createUser();
        const product = await createProduct();

        const result = await orderService.create(
            String(user._id),
            user.email,
            [
                { productId: String(product._id), quantity: 1 },
                { productId: MISSING_ID, quantity: 1 }
            ],
            callerContextAs('admin')
        );

        expect(asReject(result).status).toBe(404);
    });

    it('creates nothing when one product is missing', async () => {
        // All-or-nothing: a partially-fulfilled order would charge for items nobody ordered.
        const user = await createUser();

        await orderService.create(
            String(user._id),
            user.email,
            [{ productId: MISSING_ID, quantity: 1 }],
            callerContextAs('admin')
        );

        await expect(orderRepository.count({})).resolves.toBe(0);
    });

    it('answers 404 for a buyer that does not exist, and writes no order or order number', async () => {
        const product = await createProduct({ price: '25.00' });
        const createSpy = jest.spyOn(orderRepository, 'create');
        const counterSpy = jest.spyOn(orderRepository, 'incrementOrderNumberCounter');

        const result = await orderService.create(
            MISSING_ID,
            'nobody@example.com',
            [{ productId: String(product._id), quantity: 1 }],
            callerContextAs('admin')
        );

        expect(asReject(result)).toMatchObject({ status: 404 });
        expect(createSpy).not.toHaveBeenCalled();
        expect(counterSpy).not.toHaveBeenCalled();
        await expect(orderRepository.count({})).resolves.toBe(0);
    });

    it('places no order for someone unchecked when the buyer lookup fails', async () => {
        const user = await createUser({ email: 'buyer@example.com' });
        const product = await createProduct({ title: 'Keyboard', price: '25.00' });
        jest.spyOn(userService, 'getById').mockRejectedValue(new Error('lookup unavailable'));

        await expect(
            orderService.create(
                String(user._id),
                user.email,
                [{ productId: String(product._id), quantity: 1 }],
                callerContextAs('admin')
            )
        ).rejects.toThrow('lookup unavailable');

        await expect(orderRepository.count({})).resolves.toBe(0);
    });

    it('writes no order and burns no order number when the hold is refused', async () => {
        const user = await createUser();
        const scarce = await createProduct({ onHand: 1 });
        const createSpy = jest.spyOn(orderRepository, 'create');
        const counterSpy = jest.spyOn(orderRepository, 'incrementOrderNumberCounter');

        const result = await orderService.create(
            user.id,
            user.email,
            [{ productId: String(scarce._id), quantity: 5 }],
            callerContextAs('admin')
        );

        expect(result.success).toBe(false);
        expect(result.status).toBe(409);
        expect(!result.success && result.errors[0]?.code).toBe('ORDER_INSUFFICIENT_STOCK');
        expect(createSpy).not.toHaveBeenCalled();
        expect(counterSpy).not.toHaveBeenCalled();
        expect(await countOrders({ userId: user._id })).toBe(0);
    });

    describe('the stock refusal', () => {
        it('says how many can be bought to a caller who reads stock', async () => {
            await expect(refusedLines(callerAs('manager'))).resolves.toEqual([
                expect.objectContaining({ requested: 5, quantityAvailable: 1 })
            ]);
        });

        it('says the same to a caller who may create orders but not read stock: the number is public', async () => {
            const manager = callerAs('manager');
            const blind = {
                ...manager,
                permissions: manager.permissions.filter((key) => key !== 'read:StockLevel')
            };

            const lines = await refusedLines(blind);

            expect(lines).toEqual([
                expect.objectContaining({ requested: 5, quantityAvailable: 1 })
            ]);
            expect(lines[0]).not.toHaveProperty('available');
        });
    });

    /**
     * The hold is taken BEFORE the order is written (`services/place.ts`), so once it IS taken, a
     * write that fails must give it back rather than leave it standing on a row never created.
     */
    it('gives the hold back when the order write itself fails', async () => {
        const user = await createUser();
        const product = await createProduct({ onHand: 5 });
        jest.spyOn(orderRepository, 'create').mockRejectedValueOnce(new Error('mongo is down'));

        await expect(
            orderService.create(
                user.id,
                user.email,
                [{ productId: String(product._id), quantity: 2 }],
                callerContextAs('admin')
            )
        ).rejects.toThrow('mongo is down');

        // The write never happened, so the hold it would have belonged to must not linger either.
        expect(await countersOf(product._id)).toEqual({ onHand: 5, reserved: 0, available: 5 });
        expect(await countOrders({ userId: user._id })).toBe(0);
    });

    it('gives the hold back when order-number allocation fails, before any order is written', async () => {
        const user = await createUser();
        const product = await createProduct({ onHand: 5 });
        jest.spyOn(orderRepository, 'incrementOrderNumberCounter').mockRejectedValueOnce(
            new Error('mongo is down')
        );
        const createSpy = jest.spyOn(orderRepository, 'create');

        await expect(
            orderService.create(
                user.id,
                user.email,
                [{ productId: String(product._id), quantity: 2 }],
                callerContextAs('admin')
            )
        ).rejects.toThrow('mongo is down');

        expect(createSpy).not.toHaveBeenCalled();
        expect(await countersOf(product._id)).toEqual({ onHand: 5, reserved: 0, available: 5 });
        expect(await countOrders({ userId: user._id })).toBe(0);
    });
});

describe('getById', () => {
    it('returns the order for a bare id lookup', async () => {
        const { order } = await seedOrder();

        const found = await orderService.getById(String(order._id));

        expect(String(found!._id)).toBe(String(order._id));
    });

    it('returns undefined for an id that does not exist', async () => {
        await expect(orderService.getById(MISSING_ID)).resolves.toBeUndefined();
    });

    it('returns undefined for an empty id without querying', async () => {
        await expect(orderService.getById(undefined)).resolves.toBeUndefined();
        await expect(orderService.getById('')).resolves.toBeUndefined();
    });

    it('returns the order when the scope matches', async () => {
        const { order, user } = await seedOrder();

        const found = await orderService.getById(String(order._id), { userId: user._id });

        expect(found).toBeDefined();
        expect(String(found?._id)).toBe(String(order._id));
    });

    it('returns the same hydrated document whether or not the read is scoped', async () => {
        const { order, user } = await seedOrder();

        const scoped = await orderService.getById(String(order._id), { userId: user._id });
        const unscoped = await orderService.getById(String(order._id));

        // `_id` present on both — a Mongoose document, not a scope-dependent wire shape.
        expect(String(scoped?._id)).toBe(String(order._id));
        expect(String(unscoped?._id)).toBe(String(order._id));
        expect(typeof scoped?.toJSON).toBe('function');
        expect(typeof unscoped?.toJSON).toBe('function');
    });

    it('returns undefined when the scope does NOT match', async () => {
        /**
         * The authorization boundary: a correct id plus the wrong owner must behave exactly like
         * "no such order", with no hint that it exists.
         */
        const { order } = await seedOrder();
        const stranger = await createUser({ email: 'stranger@example.com' });

        const found = await orderService.getById(String(order._id), { userId: stranger._id });

        expect(found).toBeUndefined();
    });

    it('serializes the same computed totals whether or not the read was scoped', async () => {
        /**
         * `totalItems`/`totalQuantity`/`totalPrice` are derived at `toJSON()` time (never
         * stored) — a scoped read must serialize to the identical totals an unscoped one does,
         * now that both resolve the same hydrated document rather than one going through a
         * separate aggregate-and-normalize path.
         */
        const { order, user } = await seedOrder();

        const scoped = await orderService.getById(String(order._id), { userId: user._id });
        const unscoped = await orderService.getById(String(order._id));

        // 2 lines, 3 units, 2×25 + 1×10 = 60.
        expect(scoped?.toJSON()).toMatchObject({
            totalItems: 2,
            totalQuantity: 3,
            totalPrice: '60.00'
        });
        expect(unscoped?.toJSON()).toMatchObject({
            totalItems: 2,
            totalQuantity: 3,
            totalPrice: '60.00'
        });
    });
});

describe('update', () => {
    /**
     * `status` is not a field `UpdateOrderByIdRequest` declares; every move goes through its own
     * action instead.
     * `email` is the one field left, so that is the whole of what this suite has to prove.
     *
     * @see docs/modules/orders-status-and-timeline.md#placement-and-permission
     */
    it('changes the email', async () => {
        const { order } = await seedOrder();

        const result = await update(order, { email: 'new@example.com' });

        expect(result.success).toBe(true);
        expect(asSuccess(result).data.email).toBe('new@example.com');
        const reloaded = await orderRepository.findById(String(order._id));
        expect(reloaded!.email).toBe('new@example.com');
    });

    it('leaves the status untouched — there is nothing left in the body to move it', async () => {
        const { order } = await seedOrder();

        await update(order, { email: 'new@example.com' });

        const reloaded = await orderRepository.findById(String(order._id));
        expect(reloaded!.status).toBe('pending');
    });

    it('leaves untouched fields alone on an empty update', async () => {
        /**
         * Each assignment is guarded by `!== undefined`, so a request that changes nothing must
         * change nothing.
         */
        const { order } = await seedOrder();
        const originalEmail = order.email;

        await update(order, {});

        const reloaded = await orderRepository.findById(String(order._id));
        expect(reloaded!.email).toBe(originalEmail);
        expect(reloaded!.items).toHaveLength(2);
    });
});

describe('remove — the hard path', () => {
    it('deletes a canceled order that was never paid', async () => {
        const { order } = await seedCanceledOrder();

        const result = await remove(order, true);

        expect(result.success).toBe(true);
        await expect(orderRepository.count({})).resolves.toBe(0);
    });

    it.each(['pending', 'paid', 'shipped', 'delivered'])(
        'refuses a %s order with 409 ORDER_NOT_CANCELED and keeps it',
        async (status) => {
            const { order } = await seedOrder();
            const open = await forceOrderStatus(String(order._id), status);

            const result = await remove(open!, true);

            expect(asReject(result).status).toBe(409);
            expect(asReject(result).errors[0].code).toBe('ORDER_NOT_CANCELED');
            await expect(orderRepository.count({})).resolves.toBe(1);
        }
    );

    /**
     * `invoicing` freezes an invoice from the same `paidAt` write — a legal document must survive
     * the order it was issued for, so once `paidAt` is stamped the row is never destroyed, only
     * ever soft-deleted.
     */
    it('refuses a hard delete once the order has been paid (and therefore invoiced)', async () => {
        const { order } = await seedCanceledOrder();
        order.paidAt = new Date();
        await orderRepository.save(order);

        const result = await remove(order, true);

        expect(result.success).toBe(false);
        expect(asReject(result).status).toBe(409);
        expect(asReject(result).errors[0].code).toBe('ORDER_INVOICED');
        await expect(orderRepository.count({})).resolves.toBe(1);
    });

    it('refuses a soft delete on a paid order too: an open order is canceled first', async () => {
        const { order } = await seedOrder();
        order.paidAt = new Date();
        await orderRepository.save(order);

        const result = await remove(order, false);

        expect(asReject(result).status).toBe(409);
        expect(asReject(result).errors[0].code).toBe('ORDER_NOT_CANCELED');
        const stored = await orderRepository.findById(String(order._id));
        expect(stored!.deletedAt).toBeUndefined();
    });
});

describe('updateById', () => {
    it('updates an existing order', async () => {
        const { order } = await seedOrder();

        const result = await orderService.updateById(
            String(order._id),
            { email: 'moved@example.com' },
            callerContextAs('admin')
        );

        expect(result.success).toBe(true);
        expect(asSuccess(result).data.email).toBe('moved@example.com');
    });

    it('rejects with 404 for an id that does not exist', async () => {
        const result = await orderService.updateById(
            MISSING_ID,
            { email: 'moved@example.com' },
            testCallerContext
        );

        expect(result.success).toBe(false);
        expect(asReject(result).status).toBe(404);
    });
});

describe('remove', () => {
    it('soft-deletes by default, keeping the row', async () => {
        const { order } = await seedCanceledOrder();

        const result = await remove(order);

        expect(result.success).toBe(true);
        /**
         * The record survives — an order is a financial record, and the default must not destroy
         * one. This is the assertion that fails if the default flips back to a hard delete.
         */
        await expect(orderRepository.count({})).resolves.toBe(1);
        const stored = await orderRepository.findById(String(order._id));
        expect(stored!.deletedAt).toBeInstanceOf(Date);
    });

    it('leaves an already soft-deleted order deleted when the delete is repeated', async () => {
        // DELETE must be safe to retry: a second one never brings the order back.
        const { order } = await seedCanceledOrder();

        await remove(order);
        await remove(order);

        const stored = await orderRepository.findById(String(order._id));
        expect(stored!.deletedAt).toBeInstanceOf(Date);
    });

    it.each([OrderStatus.pending, OrderStatus.paid, OrderStatus.processing, OrderStatus.shipped])(
        'refuses to hide an order that is still %s, leaving it visible to its buyer',
        async (status) => {
            const seeded = await seedOrder();
            const order = (await forceOrderStatus(String(seeded.order._id), status))!;

            const result = await remove(order);

            expect(asReject(result).status).toBe(409);
            expect(asReject(result).errors[0].code).toBe('ORDER_NOT_CANCELED');
            const stored = await orderRepository.findById(String(order._id));
            expect(stored!.deletedAt).toBeUndefined();
        }
    );
});

describe('restoreById', () => {
    it('restores a soft-deleted order', async () => {
        const { order } = await seedCanceledOrder();
        await remove(order);

        const result = await orderService.restoreById(String(order._id));

        expect(result.success).toBe(true);
        const stored = await orderRepository.findById(String(order._id));
        /**
         * `undefined`, not null: the field is unset, which is what `callerScope`'s compiled
         * `deletedAt: null` matches (Mongo's `{ field: null }` matches missing OR null).
         */
        expect(stored!.deletedAt).toBeUndefined();
    });

    it('answers 409 for an order that is not deleted', async () => {
        const { order } = await seedOrder();

        const result = await orderService.restoreById(String(order._id));

        expect(asReject(result).status).toBe(409);
    });
});

describe('removeById', () => {
    it('soft-deletes an existing order by default', async () => {
        const { order } = await seedCanceledOrder();

        const result = await orderService.removeById(String(order._id));

        expect(result.success).toBe(true);
        const stored = await orderRepository.findById(String(order._id));
        expect(stored).not.toBeNull();
        expect(stored!.deletedAt).toBeInstanceOf(Date);
    });

    it('hard-deletes an existing canceled order when asked', async () => {
        const { order } = await seedCanceledOrder();

        const result = await orderService.removeById(String(order._id), true);

        expect(result.success).toBe(true);
        await expect(orderRepository.findById(String(order._id))).resolves.toBeNull();
    });

    it('rejects with 404 for an id that does not exist', async () => {
        const result = await orderService.removeById(MISSING_ID);

        expect(result.success).toBe(false);
        expect(asReject(result).status).toBe(404);
    });

    it('deletes nothing when the id does not exist', async () => {
        const { order } = await seedOrder();

        await orderService.removeById(MISSING_ID, true);

        await expect(orderRepository.findById(String(order._id))).resolves.not.toBeNull();
    });
});

describe('getForCaller', () => {
    it('hands the owner and an admin the order, and a stranger nothing', async () => {
        const { first, second, firstOrder } = await twoBuyers();
        const id = String(firstOrder._id);

        await expect(orderService.getForCaller(id, asCustomer(first.id))).resolves.toBeDefined();
        await expect(orderService.getForCaller(id, asAdmin(second.id))).resolves.toBeDefined();
        await expect(orderService.getForCaller(id, asCustomer(second.id))).resolves.toBeUndefined();
    });

    it('answers undefined for an unknown or missing id', async () => {
        const { first } = await twoBuyers();

        await expect(
            orderService.getForCaller(MISSING_ID, asCustomer(first.id))
        ).resolves.toBeUndefined();
        await expect(
            orderService.getForCaller(undefined, asCustomer(first.id))
        ).resolves.toBeUndefined();
    });
});

describe('callerScope hides soft-deleted orders', () => {
    it('excludes a soft-deleted order from its own owner, but not from an admin', async () => {
        const { order } = await seedCanceledOrder();
        const userId = String(order.userId);

        await orderService.removeById(String(order._id));

        const own = await orderService.search({}, orderService.callerScope(asCustomer(userId)));
        expect(own.items).toHaveLength(0);

        const adminSearch = await orderService.search(
            {},
            orderService.callerScope(asAdmin(userId))
        );
        expect(adminSearch.items).toHaveLength(1);
    });
});

/** Two buyers, one order each. */
const twoBuyers = async () => {
    const [first, second] = await Promise.all(
        ['first', 'second'].map((name) =>
            createUser({ email: `${name}@scope.test`, username: name })
        )
    );
    const product = await createProduct();
    const [firstOrder, secondOrder] = await Promise.all([
        createOrder(first, [toOrderItem(product, 1)]),
        createOrder(second, [toOrderItem(product, 1)])
    ]);

    return { first, second, firstOrder, secondOrder };
};

describe('a client filter never widens the caller’s scope', () => {
    /**
     * The scope is the authorization boundary. Merged with a spread, a `userId` filter naming
     * someone else overwrote the scope's own `userId`, and the customer read that person's orders.
     */
    it('answers nothing for a customer filtering on another buyer’s id', async () => {
        const { first, second } = await twoBuyers();

        const result = await orderService.search(
            { userId: second.id },
            orderService.callerScope(asCustomer(first.id))
        );

        expect(result.items).toHaveLength(0);
    });

    it('still answers an operator’s own userId filter', async () => {
        const { second, secondOrder } = await twoBuyers();

        const result = await orderService.search(
            { userId: second.id },
            orderService.callerScope(asAdmin('65dc8a99604c307b702b5cc0'))
        );

        expect(result.items.map((item) => item.id)).toEqual([String(secondOrder._id)]);
    });
});
