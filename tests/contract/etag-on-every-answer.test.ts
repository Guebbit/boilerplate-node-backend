/**
 * A create, a restore or an action answers the resource's REAL tag and names the resource in
 * `Content-Location` (RFC 9110 §8.8.3, §15.3.2, §6.4.2 rule 7), so the next edit needs no read.
 *
 * What the suite proves, through the real app:
 * - the tag an answer carries is accepted as `If-Match` on the resource it names (the strong claim:
 *   Express's byte-hash would be refused with 412);
 * - a write that answers no resource of its own carries no tag at all;
 * - an idempotent replay keeps both headers.
 *
 * The shared `afterEach` (`@tests/contract`) walks the spec on every answer here: a write whose
 * operation declares `ETag` must send it, and a write that sends one the spec never declares fails.
 */
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs } from '@tests/http';
import { createProduct } from '@modules/products/tests/factories';
import { createOrder, toOrderItem } from '@modules/orders/tests/factories';
import { OrderStatus } from '@types';
import { EDITS, post, taggedWrites, type Door } from '@tests/etag-answers';

setupTestDb();

/** The doors that write a shop resource; the core doors are in `tests/contract/etag-on-every-answer-core.test.ts`. */
const DOORS: Door[] = [
    {
        name: 'POST /products (a create)',
        run: async () => {
            const { bearer } = await authenticateAs('admin');
            const answer = await post('/products', bearer, {
                price: '24.90',
                title: 'Memory Foam Bed'
            });
            return {
                answer,
                resource: answer.headers['content-location'],
                bearer,
                edit: EDITS.product
            };
        }
    },
    {
        name: 'POST /products/{id}/restore',
        run: async () => {
            const { bearer } = await authenticateAs('admin');
            const product = await createProduct();
            const resource = `/products/${product.id}`;
            await api().delete(resource).set('Authorization', bearer).expect(204);
            const answer = await post(`${resource}/restore`, bearer);
            return { answer, resource, bearer, edit: EDITS.product };
        }
    },
    {
        name: 'POST /orders (a create)',
        run: async () => {
            const { bearer, user } = await authenticateAs('admin');
            const product = await createProduct();
            const answer = await post('/orders', bearer, {
                userId: String(user._id),
                email: user.email,
                items: [{ productId: String(product._id), quantity: 1 }]
            });
            return {
                answer,
                resource: answer.headers['content-location'],
                bearer,
                edit: EDITS.order
            };
        }
    },
    {
        name: 'POST /orders/{id}/cancel',
        run: async () => {
            const { bearer, user } = await authenticateAs('admin');
            const product = await createProduct();
            const order = await createOrder(user, [toOrderItem(product, 1)]);
            const resource = `/orders/${String(order._id)}`;
            const answer = await post(`${resource}/cancel`, bearer);
            return { answer, resource, bearer, edit: EDITS.order };
        }
    },
    {
        name: 'POST /orders/{id}/restore',
        run: async () => {
            const { bearer, user } = await authenticateAs('admin');
            const product = await createProduct();
            // Only a canceled order may be deleted.
            const order = await createOrder(user, [toOrderItem(product, 1)], {
                status: OrderStatus.canceled
            });
            const resource = `/orders/${String(order._id)}`;
            await api().delete(resource).set('Authorization', bearer).expect(204);
            const answer = await post(`${resource}/restore`, bearer);
            return { answer, resource, bearer, edit: EDITS.order };
        }
    },
    {
        name: 'POST /orders/{id}/override-status',
        run: async () => {
            const { bearer, user } = await authenticateAs('admin');
            const product = await createProduct();
            const order = await createOrder(user, [toOrderItem(product, 1)], {
                status: OrderStatus.paid
            });
            const resource = `/orders/${String(order._id)}`;
            const answer = await post(`${resource}/override-status`, bearer, {
                to: 'processing',
                reason: 'paid offline, forcing it forward'
            });
            return { answer, resource, bearer, edit: EDITS.order };
        }
    },
    {
        name: 'POST /orders/{id}/process',
        run: async () => {
            const { bearer, user } = await authenticateAs('admin');
            const product = await createProduct();
            const order = await createOrder(user, [toOrderItem(product, 1)], {
                status: OrderStatus.paid
            });
            const resource = `/orders/${String(order._id)}`;
            const answer = await post(`${resource}/process`, bearer);
            return { answer, resource, bearer, edit: EDITS.order };
        }
    }
];

/** The operation each shop door exercises, which the contract walk below holds the spec to. */
const DOOR_OPERATIONS: Record<string, string> = {
    'POST /products (a create)': 'createProduct',
    'POST /products/{id}/restore': 'restoreProductById',
    'POST /orders (a create)': 'createOrder',
    'POST /orders/{id}/cancel': 'cancelOrderById',
    'POST /orders/{id}/restore': 'restoreOrderById',
    'POST /orders/{id}/override-status': 'overrideOrderStatus',
    'POST /orders/{id}/process': 'processOrder'
};

describe('a create, a restore or an action answers the real tag of the resource it names', () => {
    it.each(DOORS)('$name', async ({ run }) => {
        const { answer, resource, bearer, edit } = await run();

        expect(answer.status).toBeLessThan(300);
        expect(answer.headers['content-location']).toBe(resource);
        const tag = answer.headers.etag;

        // The tag is accepted as If-Match on the resource it names: Express's byte-hash would 412.
        await api()
            .patch(resource)
            .set('Authorization', bearer)
            .set('If-Match', tag)
            .send(edit)
            .expect(200);
    });
});

describe('the answer is what a GET on its Content-Location returns right after (RFC 9110 §8.7)', () => {
    // The tag is a digest of the exact body, so equal tags mean equal bodies.
    it.each(DOORS)('$name', async ({ run }) => {
        const { answer, resource, bearer } = await run();

        const read = await api().get(resource).set('Authorization', bearer);

        expect(read.headers.etag).toBe(answer.headers.etag);
    });
});

/**
 * Tagged writes with no door above, each with the test that asserts BOTH its `ETag` and its
 * `Content-Location`.
 */
const NO_DOOR: Record<string, string> = {
    // Needs a cart with stock and a shipping method, which only the cart module's own support builds.
    checkout:
        'src/modules/cart/tests/contract/api.contract.test.ts:725-726 (ETag and Content-Location of the placed order)'
};

describe('the contract: every shop write that answers a versioned resource declares its tag', () => {
    const { versioned, writes } = taggedWrites('shop');

    it('finds versioned resources to hold writes against', () => {
        // A walk that matches nothing would pass vacuously.
        expect(versioned.size).toBeGreaterThan(3);
    });

    it('has a door, or a named place where its tag is proven, for every POST it holds', () => {
        const doors = new Set(Object.values(DOOR_OPERATIONS));
        const unproven = writes
            // An edit's own answer is held by `tests/integration/conditional-writes.test.ts`.
            .filter(({ method }) => method === 'post')
            .filter(({ operationId }) => !doors.has(operationId) && !(operationId in NO_DOOR))
            .map(({ operationId }) => operationId);

        expect(unproven).toEqual([]);
        // A walk that saw no write would pass vacuously.
        expect(writes.filter(({ method }) => method === 'post')).not.toHaveLength(0);
    });

    it('names only doors that exist', () => {
        expect(Object.keys(DOOR_OPERATIONS).toSorted()).toEqual(
            DOORS.map(({ name }) => name).toSorted()
        );
    });

    it.each(writes)('$method $operationId', ({ method, sent }) => {
        // A PATCH is a write on the resource's own URI, so it needs no `Content-Location`.
        const expected = method === 'patch' ? ['etag'] : ['etag', 'content-location'];

        expect(sent).toEqual(expect.arrayContaining(expected));
    });
});

describe('a write that answers no resource of its own carries no tag', () => {
    it('answers a search, which Express would hash, without an ETag', async () => {
        const { bearer } = await authenticateAs('admin');

        const answer = await post('/products/search', bearer).expect(200);

        expect(answer.headers).not.toHaveProperty('etag');
        expect(answer.headers).not.toHaveProperty('content-location');
    });
});

describe('an idempotent replay of a create keeps its tag and its Content-Location', () => {
    it('sends both again, marked as a replay', async () => {
        const { bearer, user } = await authenticateAs('admin');
        const product = await createProduct();
        const send = () =>
            api()
                .post('/orders')
                .set('Authorization', bearer)
                .set('Idempotency-Key', 'tagged-create-1')
                .send({
                    userId: String(user._id),
                    email: user.email,
                    items: [{ productId: String(product._id), quantity: 1 }]
                });

        const first = await send();
        const second = await send();

        expect(second.headers['idempotent-replayed']).toBe('true');
        expect(second.headers.etag).toBe(first.headers.etag);
        expect(second.headers['content-location']).toBe(first.headers['content-location']);
    });
});
