/**
 * @module
 * `orderRepository` — inserts through the fixture builder, the raw `.aggregate()` passthrough
 * `orderService.search` is built on, and `findByIdScoped`. The aggregate cases pin that the
 * repository does not reshape Mongo's pipeline stages, so `$match`/`$count`/`$addFields`/
 * pagination stay a deliberate design rather than an untested assumption. `findByIdScoped` gets
 * its own block below to pin that it always resolves the same hydrated shape, scoped or not.
 */
import { setupTestDb } from '@tests/setup-test-db';
import { createUser } from '@modules/users/tests/factories';
import { createProduct } from '@modules/products/tests/factories';
import { createOrder, makeOrder, toOrderItem } from '@modules/orders/tests/factories';
import { orderRepository } from '../../repository';
import { toMinorUnits } from '@domain-primitives/money';
import { DEFAULT_SORT } from '@infrastructure/persistence/search';

setupTestDb();

/** One order stored as `n-a`; `N-A` is the wrong case for it. */
const storeOrder = async () => {
    const user = await createUser();
    const product = await createProduct();
    await createOrder(user, [toOrderItem(product, 1)], { orderNumber: 'n-a' });
};

/** What `search` finds for the wrong-case number under a sort: [rows, total]. */
const searched = (sort: string[]) =>
    orderRepository
        .search({ orderNumber: 'N-A', sort }, {})
        .then(({ items, meta }) => [items.length, meta.totalItems]);

/** The export's count and the rows its stream yields, for the same filter. */
const exported = async (sort: string[]) => {
    const filters = { orderNumber: 'N-A', sort };
    let streamed = 0;
    for await (const _row of orderRepository.streamMatching(filters)) streamed += 1;
    return [await orderRepository.countMatching(filters), streamed];
};

describe('orderRepository', () => {
    describe('create', () => {
        it('inserts an order and returns the Mongoose document', async () => {
            const user = await createUser();
            const product = await createProduct({ price: '15.00' });
            const order = await createOrder(user, [toOrderItem(product, 2)]);

            expect(order._id).toBeDefined();
            expect(order.email).toBe(user.email);
            expect(String(order.userId)).toBe(user._id.toString());
        });

        it('stores the correct quantity for each order line', async () => {
            const user = await createUser();
            const product = await createProduct();
            const order = await createOrder(user, [toOrderItem(product, 5)]);

            expect(order.items).toHaveLength(1);
            expect(order.items[0].quantity).toBe(5);
        });

        it('stores the full product snapshot (title, price) in the order', async () => {
            const user = await createUser();
            const product = await createProduct({
                title: 'Snapshot Test',
                price: '29.99'
            });
            const order = await createOrder(user, [toOrderItem(product, 1)]);

            /**
             * The product object is embedded, not referenced by ObjectId — already typed as the
             * frozen snapshot, so no cast is needed to read its plain fields.
             */
            const snapshot = order.items[0].product;
            expect(snapshot.title).toBe('Snapshot Test');
            expect(snapshot.price).toBe('29.99');
        });

        it('supports multiple products in a single order', async () => {
            const user = await createUser();
            const [p1, p2] = await Promise.all([
                createProduct({ title: 'Product 1' }),
                createProduct({ title: 'Product 2' })
            ]);
            const order = await createOrder(user, [toOrderItem(p1, 1), toOrderItem(p2, 3)]);

            expect(order.items).toHaveLength(2);
        });
    });

    describe('aggregate', () => {
        it('returns all orders when given a match-all pipeline', async () => {
            const user = await createUser();
            const product = await createProduct();
            await createOrder(user, [toOrderItem(product, 1)]);
            await createOrder(user, [toOrderItem(product, 2)]);

            /**
             * An empty $match stage matches every document.
             * MongoDB (and Mongoose) require at least one stage; passing an
             * empty array throws MongooseError: Aggregate has empty pipeline.
             */
            const results = await orderRepository.aggregate([{ $match: {} }]);

            expect(results).toHaveLength(2);
        });

        it('applies a $match stage to filter results', async () => {
            const user = await createUser();
            const product = await createProduct();
            const order = await createOrder(user, [toOrderItem(product, 1)]);

            // Only orders for this specific user
            const results = await orderRepository.aggregate([{ $match: { userId: order.userId } }]);

            expect(results).toHaveLength(1);
        });

        it('applies a $count stage and returns the document count', async () => {
            const user = await createUser();
            const product = await createProduct();
            await createOrder(user, [toOrderItem(product, 1)]);
            await createOrder(user, [toOrderItem(product, 2)]);
            await createOrder(user, [toOrderItem(product, 3)]);

            const [result] = await orderRepository.aggregate<{ total: number }>([
                { $count: 'total' }
            ]);

            expect(result.total).toBe(3);
        });

        it('adds computed fields with $addFields', async () => {
            const user = await createUser();
            const product = await createProduct({ price: '10.00' });
            await createOrder(user, [toOrderItem(product, 4)]);

            // Manually compute totalPrice the same way the Order service does
            const [result] = await orderRepository.aggregate<{
                totalQuantity: number;
                totalPrice: unknown;
            }>([
                {
                    $addFields: {
                        totalQuantity: { $sum: '$items.quantity' },
                        totalPrice: {
                            $sum: {
                                $map: {
                                    input: '$items',
                                    as: 'p',
                                    in: { $multiply: ['$$p.product.price', '$$p.quantity'] }
                                }
                            }
                        }
                    }
                }
            ]);

            expect(result.totalQuantity).toBe(4);
            // A sum of stored money stays a Decimal128 until it is read as minor units.
            expect(toMinorUnits(result.totalPrice, 'EUR')).toBe(4000); // 10 × 4
        });

        it('handles the $sort + $skip + $limit pagination pattern', async () => {
            const user = await createUser();
            const product = await createProduct();
            // Insert 5 orders
            for (let i = 0; i < 5; i++) {
                await orderRepository.create(makeOrder(user, [toOrderItem(product, i + 1)]));
            }

            const page2 = await orderRepository.aggregate([
                /**
                 * The tiebreaker rides along here too: a page is only well-defined when the sort
                 * preceding its `$skip` is total. See `DEFAULT_SORT`.
                 */
                { $sort: DEFAULT_SORT },
                { $skip: 3 },
                { $limit: 10 }
            ]);

            // 5 total, skip 3 → 2 remaining
            expect(page2).toHaveLength(2);
        });
    });

    /**
     * A text filter matched whole (`orderNumber`) follows the list's order: case-blind when the
     * list is sorted by text (`email`), as written under any other order. The page, the total and
     * the export's own count and stream must all say the same.
     */
    describe('a whole-match text filter under a sort', () => {
        it('is case-blind in the page and the total under an email sort', async () => {
            await storeOrder();

            expect(await searched(['email'])).toEqual([1, 1]);
        });

        it('is exact in the page and the total under a status sort', async () => {
            await storeOrder();

            expect(await searched(['status'])).toEqual([0, 0]);
        });

        it('counts what the export streams, case-blind under an email sort', async () => {
            await storeOrder();

            expect(await exported(['email'])).toEqual([1, 1]);
        });

        it('counts what the export streams, exact under a date sort', async () => {
            await storeOrder();

            expect(await exported(['-createdAt'])).toEqual([0, 0]);
        });
    });

    /**
     * `findByIdScoped` always resolves the same hydrated shape, scoped or not — a single
     * `findOne({ _id, ...scope })`, never the aggregation pipeline `search` uses. Pinned here
     * because neither TypeScript nor a response-body assertion (both shapes serialize the same
     * `id`) can catch a regression back to two shapes before it reaches a caller.
     */
    describe('findByIdScoped', () => {
        it('resolves the same hydrated document whether or not the read is scoped', async () => {
            const user = await createUser();
            const product = await createProduct();
            const order = await createOrder(user, [toOrderItem(product, 1)]);
            const expected = order._id.toString();

            const asAdmin = await orderRepository.findByIdScoped(expected);
            const scopedToOwner = await orderRepository.findByIdScoped(
                expected,
                orderRepository.ownerScope(String(user._id))
            );

            /**
             * `_id` present on both, not just `id` — the property only a hydrated document
             * carries, and the one a wire-shaped row would have already dropped.
             */
            expect(asAdmin?._id.toString()).toBe(expected);
            expect(scopedToOwner?._id.toString()).toBe(expected);
            /**
             * `.toJSON` is a Mongoose document method — proof this is a real document, not a
             * plain object shaped like one.
             */
            expect(typeof asAdmin?.toJSON).toBe('function');
            expect(typeof scopedToOwner?.toJSON).toBe('function');
        });

        it('still refuses an order the scope does not cover', async () => {
            // Distinct emails, not the factory default: `users.email` is unique.
            const [owner, stranger] = await Promise.all([
                createUser({ email: 'owner@example.com' }),
                createUser({ email: 'stranger@example.com' })
            ]);
            const product = await createProduct();
            const order = await createOrder(owner, [toOrderItem(product, 1)]);

            const asStranger = await orderRepository.findByIdScoped(
                String(order._id),
                orderRepository.ownerScope(String(stranger._id))
            );

            expect(asStranger).toBeUndefined();
        });
    });
});
