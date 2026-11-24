/**
 * @module
 * The shop's half of the write-method standard, over real HTTP: the empty-string rows for the cart,
 * orders, delivery, inventory, products, addresses and contact tasks, a stock write and a contact request replayed under their
 * `Idempotency-Key`, a product's conditional writes, and a public cached read answering 304. The
 * rules that hold across every module are in `tests/contract/write-methods.test.ts`.
 *
 * @see docs/understand/write-methods.md#the-three-verbs-in-one-table
 */

import { randomUUID } from 'node:crypto';
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs } from '@tests/http';
import { roleReaching } from '@tests/shopper-routes';
import { MISSING_ID } from '@tests/ids';
import { createProduct } from '@modules/products/tests/factories';

setupTestDb();

/** What one row of a table sends: the verb, the URL, and the body. */
type WriteCase = readonly [method: 'post' | 'put' | 'patch', url: string, body: object];

/** The shop rows of the empty-string table: each with `minLength: 1` and `''` in it. */
const EMPTY_STRING_CASES: readonly WriteCase[] = [
    ['post', '/cart/checkout', { notes: '', expectedTotal: { amount: '0.00', currency: 'EUR' } }],
    ['put', '/cart/shipping-method', { shippingMethodId: '' }],
    [
        'post',
        '/account/addresses',
        { fullName: 'A', street: 's', city: 'c', zip: 'z', country: 'IT', label: '' }
    ],
    [
        'post',
        '/account/addresses',
        { fullName: 'A', street: 's', city: 'c', zip: 'z', country: 'IT', phone: '' }
    ],
    ['post', `/orders/${MISSING_ID}/payments`, { method: 'cash', reference: '' }],
    ['post', `/delivery/fulfillment-orders/${MISSING_ID}/shipments`, { trackingCode: '' }],
    ['post', `/inventory/levels/${MISSING_ID}/receive`, { quantity: 1, note: '' }],
    ['post', `/inventory/levels/${MISSING_ID}/adjust`, { delta: 1, note: '' }],
    ['patch', `/products/${MISSING_ID}`, { tags: [''] }],
    ['patch', `/products/${MISSING_ID}`, { categories: [''] }],
    ['post', '/tasks', { name: '', email: 'a@b.co', subject: 's', message: 'm' }]
];

describe('an empty string is never a stored value', () => {
    it.each(EMPTY_STRING_CASES)('%s %s answers 422', async (method, url, body) => {
        const { bearer } = await authenticateAs(roleReaching({ path: url }));

        // The key rides on every case: the stock and ship doors refuse a request without it (400).
        const response = await api()
            [method](url)
            .set('Authorization', bearer)
            .set('Idempotency-Key', randomUUID())
            .send(body);

        expect(response.status).toBe(422);
    });
});

/** One contact request under a fixed key, as a client retrying would send it. */
const sendKeyedContact = () =>
    api()
        .post('/tasks')
        .set('Idempotency-Key', 'located-replay-1')
        .send({ email: 'ada@example.com', subject: 'Replay', message: 'Once only, please.' });

describe('a bodiless 202 under an Idempotency-Key', () => {
    it('replays a keyed contact request as the same empty 202', async () => {
        const first = await sendKeyedContact();
        const second = await sendKeyedContact();

        expect(first.status).toBe(202);
        expect(second.status).toBe(202);
        expect(second.headers['idempotent-replayed']).toBe('true');
        expect(second.text).toBe('');
    });
});

describe('stock writes replay under an Idempotency-Key', () => {
    it.each([
        ['receive', { quantity: 5 }, 5],
        ['adjust', { delta: -2 }, -2]
    ])('a retried %s call moves the stock once', async (route, amount, expectedDelta) => {
        const { bearer } = await authenticateAs('admin');
        const product = await createProduct({ title: 'Cedar Toy', price: '5.00', onHand: 10 });
        const send = () =>
            api()
                .post(`/inventory/levels/${String(product._id)}/${route}`)
                .set('Authorization', bearer)
                .set('Idempotency-Key', `stock-${route}-1`)
                .send(amount);

        const first = await send();
        const second = await send();

        expect(first.status).toBe(200);
        expect(second.headers['idempotent-replayed']).toBe('true');
        expect(second.body).toEqual(first.body);
        expect(first.body.onHand).toBe(10 + expectedDelta);
    });
});

/** A well-formed two-part tag whose edit part a fresh row is not at. */
const STALE_TAG = '"1.stale"';

describe('conditional writes (RFC 9110 §13.1.1)', () => {
    /**
     * The shared response check (`@tests/contract`) fails a 200 that forgets the `ETag` the spec
     * requires, and a 412 the operation never declared — so these cases pin the spec AND the server.
     */
    it('refuses a stale If-Match on a PATCH with a documented 412', async () => {
        const { bearer } = await authenticateAs('admin');
        const product = await createProduct();

        const response = await api()
            .patch(`/products/${product.id}`)
            .set('Authorization', bearer)
            .set('If-Match', STALE_TAG)
            .send({ active: false });

        expect(response.status).toBe(412);
        expect(response.body.errors[0].code).toBe('PRECONDITION_FAILED');
    });

    it('refuses a stale If-Match on a DELETE with a documented 412', async () => {
        const { bearer } = await authenticateAs('admin');
        const product = await createProduct();

        const response = await api()
            .delete(`/products/${product.id}`)
            .set('Authorization', bearer)
            .set('If-Match', STALE_TAG);

        expect(response.status).toBe(412);
    });

    it('sends the ETag on a read and on the write that follows it', async () => {
        const { bearer } = await authenticateAs('admin');
        const product = await createProduct();

        const read = await api().get(`/products/${product.id}`).set('Authorization', bearer);
        const write = await api()
            .patch(`/products/${product.id}`)
            .set('Authorization', bearer)
            .set('If-Match', read.headers.etag)
            .send({ active: false });

        expect(write.status).toBe(200);
        expect(write.headers.etag).not.toBe(read.headers.etag);
    });
});

describe('a public cached read answers 304 too', () => {
    // `GET /products/facets` mounts `setCache`; same shared response check as above.
    it('answers a matching If-None-Match with an empty 304', async () => {
        const read = await api().get('/products/facets');
        const revalidated = await api()
            .get('/products/facets')
            .set('If-None-Match', read.headers.etag);

        expect(read.status).toBe(200);
        expect(revalidated.status).toBe(304);
        expect(revalidated.text).toBe('');
    });
});
