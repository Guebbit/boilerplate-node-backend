/**
 * @module
 * Contract tests for /cart. Every route requires authentication and answers the same
 * `CartResponseEnvelope` — six endpoints sharing one shape is the easiest place for
 * serialization drift to hide. The cart is built through the API, not a fixture builder:
 * `CartResponse` is a computed view, not a serialization of the document, so a hand-written
 * fixture would assert a shape the app never produces. Behavioural rules belong to the service
 * suites; these assertions exist to make sure each contract branch is reached.
 */

import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs, authenticateAsRole, staleBearerFor } from '@tests/http';
import { checkoutAs, shownTotal } from '@tests/checkout-as';
import { withEnvironmentOverrides } from '@tests/environment';
import { giveAddress } from '@modules/addresses/tests/factories';
import { createProduct } from '@modules/products/tests/factories';
import { productService } from '@modules/products';
import { forceStockLevel } from '@modules/inventory/tests/factories';
import { testCallerContext } from '@tests/callers';
import { createOrder, toOrderItem } from '@modules/orders/tests/factories';
import { createUser } from '@modules/users/tests/factories';
import { MISSING_ID } from '@tests/ids';
import { t } from '@infrastructure/i18n';
import { auditLogger } from '@infrastructure/adapters/logger';
import { settleOutboxNudges } from '@kernel/outbox';

setupTestDb();

/**
 * Logs a user in and puts one product in their cart, returning both. The account keeps one
 * address, since every checkout order carries a billing address.
 */
const authenticateWithCart = async (quantity = 2) => {
    const { bearer, user } = await authenticateAs('user');
    await giveAddress(user.id);
    const product = await createProduct();
    const response = await api()
        .post('/cart/items')
        .set('Authorization', bearer)
        .send({ productId: String(product._id), quantity });

    if (response.status !== 200)
        throw new Error(
            `cart setup failed: POST /cart/items returned ${response.status} — ${JSON.stringify(response.body)}`
        );

    return { bearer, product };
};

describe('GET /cart', () => {
    it('matches the contract for an empty cart', async () => {
        const { bearer } = await authenticateAs('user');
        const response = await api().get('/cart').set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(0);
    });

    it('matches the contract for a cart holding items', async () => {
        const { bearer } = await authenticateWithCart();
        const response = await api().get('/cart').set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(1);
    });

    it('matches the contract for a line over what can be bought: CartResponseItem carries the number', async () => {
        const { bearer } = await authenticateAs('user');
        const scarce = await createProduct({ onHand: 10 });
        await api()
            .post('/cart/items')
            .set('Authorization', bearer)
            .send({ productId: String(scarce._id), quantity: 3 });
        // A sale after the add: a cart reserves nothing.
        await forceStockLevel(scarce._id, 1, 0);

        const response = await api().get('/cart').set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toEqual([
            {
                productId: String(scarce._id),
                quantity: 3,
                availability: 'in_stock',
                quantityAvailable: 1,
                canIncrease: false
            }
        ]);
        expect(response.body.checkoutable).toBe(false);
    });

    it('clamps POST and PATCH /cart/items to what can be bought, answering 200 with a warning', async () => {
        const { bearer } = await authenticateAs('user');
        const scarce = await createProduct({ onHand: 3 });
        const productId = String(scarce._id);

        const added = await api()
            .post('/cart/items')
            .set('Authorization', bearer)
            .send({ productId, quantity: 5 });
        const raised = await api()
            .patch(`/cart/items/${productId}`)
            .set('Authorization', bearer)
            .send({ quantity: 4 });
        const lowered = await api()
            .patch(`/cart/items/${productId}`)
            .set('Authorization', bearer)
            .send({ quantity: 2 });

        expect(added.status).toBe(200);
        expect(added.body.items[0]).toMatchObject({ quantity: 3, quantityAvailable: 3 });
        expect(added.body.warnings).toEqual([
            { code: 'MERCHANDISE_NOT_ENOUGH_STOCK', productId, requested: 5, resulting: 3 }
        ]);
        expect(raised.body.items[0].quantity).toBe(3);
        expect(raised.body.warnings).toEqual([
            { code: 'MERCHANDISE_NOT_ENOUGH_STOCK', productId, requested: 4, resulting: 3 }
        ]);
        // Lowering is always allowed, and a write that landed as asked carries no warning.
        expect(lowered.body.items[0].quantity).toBe(2);
        expect(lowered.body.warnings).toBeUndefined();
    });

    it('says a line at the per-line ceiling cannot grow, and a buyable cart is checkoutable', async () => {
        const { bearer } = await authenticateAs('user');
        const product = await createProduct();
        // The default per-line ceiling is 10.
        await api()
            .post('/cart/items')
            .set('Authorization', bearer)
            .send({ productId: String(product._id), quantity: 10 });

        const response = await api().get('/cart').set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items[0]).toMatchObject({ quantity: 10, canIncrease: false });
        expect(response.body.checkoutable).toBe(true);
    });

    it('prints the total as decimal text with its currency: what checkout names back as expectedTotal', async () => {
        const { bearer } = await authenticateAs('user');
        const product = await createProduct({ price: '25.50' });
        await api()
            .post('/cart/items')
            .set('Authorization', bearer)
            .send({ productId: String(product._id), quantity: 2 });

        const response = await api().get('/cart').set('Authorization', bearer);

        expect(response.body.summary).toMatchObject({ totalPrice: '51.00', currency: 'EUR' });
        expect(response.body.summary).not.toHaveProperty('expectedTotal');
    });
});

describe('POST /cart/items', () => {
    it('matches the contract when adding an item', async () => {
        const { bearer } = await authenticateAs('user');
        const product = await createProduct();
        const response = await api()
            .post('/cart/items')
            .set('Authorization', bearer)
            .send({ productId: String(product._id), quantity: 3 });

        // A line is written through its parent: 200 + the whole cart, never 201 or a Location.
        expect(response.status).toBe(200);
        expect(response.headers.location).toBeUndefined();
        expect(response.body.summary.totalQuantity).toBe(3);
    });

    /**
     * "Add to cart" GROWS a line already there (Shopify, commercetools): the same button
     * pressed twice makes two.
     */
    it('grows an existing line, answering 200 with no Location', async () => {
        const { bearer, product } = await authenticateWithCart(2);

        const response = await api()
            .post('/cart/items')
            .set('Authorization', bearer)
            .send({ productId: String(product._id), quantity: 3 });

        expect(response.status).toBe(200);
        expect(response.headers.location).toBeUndefined();
        expect(response.body.summary.totalQuantity).toBe(5);
    });

    it('422s an add that would push a line past the per-line ceiling', () =>
        withEnvironmentOverrides({ NODE_CART_LINE_MAX_QUANTITY: '2' }, async () => {
            const { bearer, product } = await authenticateWithCart(2);

            const response = await api()
                .post('/cart/items')
                .set('Authorization', bearer)
                .send({ productId: String(product._id), quantity: 1 });

            expect(response.status).toBe(422);
            expect(response.body.errors[0].code).toBe('CART_QUANTITY_LIMIT');
        }));

    it('422s an add whose new line is already past the per-line ceiling', () =>
        withEnvironmentOverrides({ NODE_CART_LINE_MAX_QUANTITY: '10' }, async () => {
            const { bearer } = await authenticateAs('user');
            const product = await createProduct();

            const response = await api()
                .post('/cart/items')
                .set('Authorization', bearer)
                .send({ productId: String(product._id), quantity: 11 });

            expect(response.status).toBe(422);
            expect(response.body.errors[0].code).toBe('CART_QUANTITY_LIMIT');
        }));

    it('matches the error contract for a product that does not exist', async () => {
        const { bearer } = await authenticateAs('user');
        const response = await api()
            .post('/cart/items')
            .set('Authorization', bearer)
            .send({ productId: MISSING_ID, quantity: 1 });

        expect(response.status).toBe(404);
    });

    it('matches the error contract for a product outside the public catalogue', async () => {
        /**
         * A real row with a well-formed id, which is what separates this from the case above:
         * the 404 is the SCOPE refusing it, not the id matching nothing.
         */
        const { bearer } = await authenticateAs('user');
        const hidden = await createProduct({ active: false });
        const response = await api()
            .post('/cart/items')
            .set('Authorization', bearer)
            .send({ productId: String(hidden._id), quantity: 1 });

        expect(response.status).toBe(404);
    });
});

/**
 * Everyone signed in shops: no rule gates the basket, so a staff member fills one like any
 * customer, verified or not.
 */
describe('POST /cart/items — who may shop', () => {
    it.each([
        'customer',
        'unverified',
        'manager',
        'warehouse',
        'support',
        'editor',
        'moderator',
        'admin'
    ])('lets a %s add to the basket', async (role) => {
        const { bearer } = await authenticateAsRole(role);
        const product = await createProduct();

        const response = await api()
            .post('/cart/items')
            .set('Authorization', bearer)
            .send({ productId: String(product._id), quantity: 1 });

        expect(response.status).toBe(200);
    });
});

/** `POST /cart/merge` with one guest line, and the `Idempotency-Key` header when a key is given. */
const mergeOnce = (bearer: string, key: string | undefined, quantity: number, id: string) => {
    const request = api().post('/cart/merge').set('Authorization', bearer);
    return (key ? request.set('Idempotency-Key', key) : request).send({
        lines: [{ productId: id, quantity }]
    });
};

/**
 * What the cart holds of the product, read back through `GET /cart`. The body is untyped
 * (supertest), so the one `as` says what the contract guarantees it is.
 */
const heldOf = (bearer: string, id: string) =>
    api()
        .get('/cart')
        .set('Authorization', bearer)
        .then(
            (response) =>
                (response.body.items as { productId: string; quantity: number }[]).find(
                    (item) => item.productId === id
                )?.quantity ?? 0
        );

describe('POST /cart/merge', () => {
    it('matches the contract when every guest line lands: the cart, and one result with no reason', async () => {
        const { bearer } = await authenticateAs('user');
        const product = await createProduct();

        const response = await api()
            .post('/cart/merge')
            .set('Authorization', bearer)
            .send({ lines: [{ productId: String(product._id), quantity: 2 }] });

        expect(response.status).toBe(200);
        expect(response.body.lines).toEqual([
            { productId: String(product._id), requested: 2, resulting: 2 }
        ]);
        expect(response.body.warnings).toBeUndefined();
        expect(response.body.cart.items).toHaveLength(1);
    });

    it('takes 100 guest lines and refuses 101 with a 422', async () => {
        const { bearer } = await authenticateAs('user');
        const product = await createProduct();
        const line = { productId: String(product._id), quantity: 1 };
        const merge = (count: number) =>
            api()
                .post('/cart/merge')
                .set('Authorization', bearer)
                .send({ lines: Array.from({ length: count }, () => line) });

        const accepted = await merge(100);
        const refused = await merge(101);

        expect([accepted.status, refused.status]).toEqual([200, 422]);
    });

    it('matches the contract for every reason a line can carry, one result per line in request order', async () => {
        const { bearer } = await authenticateAs('user');
        const held = await createProduct();
        const scarce = await createProduct({ onHand: 3 });
        await api()
            .post('/cart/items')
            .set('Authorization', bearer)
            .send({ productId: String(held._id), quantity: 1 });

        const response = await api()
            .post('/cart/merge')
            .set('Authorization', bearer)
            .send({
                lines: [
                    { productId: String(held._id), quantity: 2 },
                    { productId: String(scarce._id), quantity: 5 },
                    { productId: MISSING_ID, quantity: 1 }
                ]
            });

        expect(response.status).toBe(200);
        expect(response.body.lines).toEqual([
            {
                productId: String(held._id),
                requested: 2,
                resulting: 3,
                reason: 'summed'
            },
            // Short: added up to what can be bought, and warned below.
            { productId: String(scarce._id), requested: 5, resulting: 3 },
            { productId: MISSING_ID, requested: 1, resulting: 0, reason: 'removed' }
        ]);
        expect(response.body.warnings).toEqual([
            {
                code: 'MERCHANDISE_NOT_ENOUGH_STOCK',
                productId: String(scarce._id),
                requested: 5,
                resulting: 3
            }
        ]);
    });

    it('matches the contract when a line is removed: 200, with the line, and the rest landed', async () => {
        const { bearer } = await authenticateAs('user');
        const kept = await createProduct();

        const response = await api()
            .post('/cart/merge')
            .set('Authorization', bearer)
            .send({
                lines: [
                    { productId: MISSING_ID, quantity: 1 },
                    { productId: String(kept._id), quantity: 1 }
                ]
            });

        expect(response.status).toBe(200);
        expect(response.body.lines.map(({ reason }: { reason?: string }) => reason)).toEqual([
            'removed',
            undefined
        ]);
        expect(response.body.cart.items).toHaveLength(1);
    });

    describe('with an Idempotency-Key', () => {
        it('adds the guest cart once and replays the first answer to a retry after a lost response', async () => {
            const { bearer } = await authenticateAs('user');
            const product = await createProduct();
            const id = String(product._id);

            const first = await mergeOnce(bearer, 'merge-replay-key-1', 2, id);
            // The client never saw `first`; it sends the same request again.
            const retry = await mergeOnce(bearer, 'merge-replay-key-1', 2, id);

            expect(retry.status).toBe(200);
            expect(retry.headers['idempotent-replayed']).toBe('true');
            expect(retry.body).toEqual(first.body);
            await expect(heldOf(bearer, id)).resolves.toBe(2);
        });

        it('refuses the same key on another body, and adds nothing for it', async () => {
            const { bearer } = await authenticateAs('user');
            const product = await createProduct();
            const id = String(product._id);

            await mergeOnce(bearer, 'merge-replay-key-2', 2, id);
            const reused = await mergeOnce(bearer, 'merge-replay-key-2', 5, id);

            expect(reused.status).toBe(422);
            await expect(heldOf(bearer, id)).resolves.toBe(2);
        });

        it('adds twice without one: the header is a courtesy the client asks for', async () => {
            const { bearer } = await authenticateAs('user');
            const product = await createProduct();
            const id = String(product._id);

            await mergeOnce(bearer, undefined, 2, id);
            await mergeOnce(bearer, undefined, 2, id);

            await expect(heldOf(bearer, id)).resolves.toBe(4);
        });
    });

    it.each([
        ['an empty list', { lines: [] }],
        ['a quantity of zero', { lines: [{ productId: MISSING_ID, quantity: 0 }] }],
        ['no body', {}]
    ])('matches the error contract for %s', async (_name, body) => {
        const { bearer } = await authenticateAs('user');

        const response = await api().post('/cart/merge').set('Authorization', bearer).send(body);

        expect(response.status).toBe(422);
    });

    it.each(['manager', 'admin'])('merges a guest basket into a %s’s own', async (role) => {
        const { bearer } = await authenticateAsRole(role);
        const product = await createProduct();

        const response = await api()
            .post('/cart/merge')
            .set('Authorization', bearer)
            .send({ lines: [{ productId: String(product._id), quantity: 1 }] });

        expect(response.status).toBe(200);
    });
});

describe('the cart URLs a line no longer has', () => {
    // A line is written through `/cart/items`; the root and the product id are not doors.
    it('answers POST and DELETE on /cart 405, naming the read', async () => {
        const { bearer } = await authenticateWithCart();

        const added = await api()
            .post('/cart')
            .set('Authorization', bearer)
            .send({ productId: MISSING_ID, quantity: 1 });
        const removed = await api().delete('/cart').set('Authorization', bearer);

        expect([added.status, removed.status]).toEqual([405, 405]);
        expect([added.headers.allow, removed.headers.allow]).toEqual([
            'GET, HEAD, OPTIONS',
            'GET, HEAD, OPTIONS'
        ]);
    });

    it('answers a GET of the line collection 405, since the cart is the read', async () => {
        const { bearer } = await authenticateAs('user');

        const response = await api().get('/cart/items').set('Authorization', bearer);

        expect(response.status).toBe(405);
        expect(response.headers.allow).toBe('DELETE, OPTIONS, POST');
    });
});

describe('DELETE /cart/items', () => {
    it('matches the contract when clearing the whole cart', async () => {
        const { bearer } = await authenticateWithCart();
        const response = await api().delete('/cart/items').set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(0);
    });

    it('answers 200 for a cart that is already empty', async () => {
        const { bearer } = await authenticateAs('user');

        const response = await api().delete('/cart/items').set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(0);
    });
});

describe('PATCH /cart/items/{productId}', () => {
    it('matches the contract when setting a quantity', async () => {
        const { bearer, product } = await authenticateWithCart();
        const response = await api()
            .patch(`/cart/items/${String(product._id)}`)
            .set('Authorization', bearer)
            .send({ quantity: 5 });

        expect(response.status).toBe(200);
        expect(response.body.summary.totalQuantity).toBe(5);
    });

    /**
     * A change never creates (a PUT that creates MUST answer 201, RFC 9110 §9.3.4, and a line has
     * no URL to answer it with): a line the cart does not hold is a 404 and the cart is unchanged.
     */
    it('404s a line the cart does not hold, and creates nothing', async () => {
        const { bearer } = await authenticateAs('user');
        const product = await createProduct();

        const response = await api()
            .patch(`/cart/items/${String(product._id)}`)
            .set('Authorization', bearer)
            .send({ quantity: 4 });
        const cart = await api().get('/cart').set('Authorization', bearer);

        expect(response.status).toBe(404);
        expect(response.body.errors[0].message).toBe(t('cart.item-not-found'));
        expect(cart.body.items).toHaveLength(0);
    });

    it('also takes the body as application/merge-patch+json', async () => {
        const { bearer, product } = await authenticateWithCart();

        const response = await api()
            .patch(`/cart/items/${String(product._id)}`)
            .set('Authorization', bearer)
            .set('Content-Type', 'application/merge-patch+json')
            .send(JSON.stringify({ quantity: 6 }));

        expect(response.status).toBe(200);
        expect(response.body.summary.totalQuantity).toBe(6);
    });

    it('404s a held line whose product the storefront no longer shows', async () => {
        const { bearer, product } = await authenticateWithCart();
        await productService.updateById(String(product._id), { active: false }, testCallerContext);

        const response = await api()
            .patch(`/cart/items/${String(product._id)}`)
            .set('Authorization', bearer)
            .send({ quantity: 3 });

        expect(response.status).toBe(404);
        expect(response.body.errors[0].message).toBe(t('products.not-found'));
    });

    it('sets rather than adds: repeating the same PATCH leaves the same cart', async () => {
        const { bearer, product } = await authenticateWithCart(2);
        const send = () =>
            api()
                .patch(`/cart/items/${String(product._id)}`)
                .set('Authorization', bearer)
                .send({ quantity: 5 });

        const first = await send();
        const second = await send();

        expect(second.status).toBe(200);
        expect(second.body.summary.totalQuantity).toBe(first.body.summary.totalQuantity);
    });

    it('matches the error contract for an invalid body', async () => {
        const { bearer, product } = await authenticateWithCart();
        const response = await api()
            .patch(`/cart/items/${String(product._id)}`)
            .set('Authorization', bearer)
            .send({ quantity: 0 });

        expect(response.status).toBe(422);
    });

    it('matches the error contract for a product that does not exist', async () => {
        /**
         * The catalogue gate lives in the service: nothing in the route itself asks the
         * catalogue anything.
         */
        const { bearer } = await authenticateAs('user');
        const response = await api()
            .patch(`/cart/items/${MISSING_ID}`)
            .set('Authorization', bearer)
            .send({ quantity: 1 });

        expect(response.status).toBe(404);
    });

    it('matches the error contract for a product outside the public catalogue', async () => {
        const { bearer } = await authenticateAs('user');
        const hidden = await createProduct({ active: false });
        const response = await api()
            .patch(`/cart/items/${String(hidden._id)}`)
            .set('Authorization', bearer)
            .send({ quantity: 1 });

        expect(response.status).toBe(404);
    });
});

describe('PUT /cart/shipping-method', () => {
    it('matches the contract when choosing a method that fits the basket', async () => {
        const { bearer } = await authenticateWithCart();
        const response = await api()
            .put('/cart/shipping-method')
            .set('Authorization', bearer)
            .send({ shippingMethodId: 'standard' });

        expect(response.status).toBe(200);
        expect(response.body.shipping.selected).toBe('standard');
        expect(Number(response.body.summary.shippingCost)).toBeGreaterThanOrEqual(0);
    });

    it('matches the contract when clearing the choice with null', async () => {
        const { bearer } = await authenticateWithCart();
        await api()
            .put('/cart/shipping-method')
            .set('Authorization', bearer)
            .send({ shippingMethodId: 'standard' });

        const response = await api()
            .put('/cart/shipping-method')
            .set('Authorization', bearer)
            .send({ shippingMethodId: null });

        expect(response.status).toBe(200);
        expect(response.body.shipping).not.toHaveProperty('selected');
    });

    it('matches the error contract for an unknown method', async () => {
        const { bearer } = await authenticateWithCart();
        const response = await api()
            .put('/cart/shipping-method')
            .set('Authorization', bearer)
            .send({ shippingMethodId: 'teleport' });

        expect(response.status).toBe(404);
        // The storefront branches on this code, not on the status.
        expect(response.body.errors[0].code).toBe('CART_SHIPPING_METHOD_NOT_FOUND');
    });

    it('matches the error contract for a digital-only basket', async () => {
        const { bearer } = await authenticateAs('user');
        const digital = await createProduct({ requiresShipping: false });
        await api()
            .post('/cart/items')
            .set('Authorization', bearer)
            .send({ productId: String(digital._id), quantity: 1 });

        const response = await api()
            .put('/cart/shipping-method')
            .set('Authorization', bearer)
            .send({ shippingMethodId: 'standard' });

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('CART_SHIPPING_NOT_APPLICABLE');
    });

    it("matches the error contract for a basket outside the method's weight range", async () => {
        const { bearer } = await authenticateAs('user');
        // express's ceiling is 5000g.
        const heavy = await createProduct({ weight: 6000, requiresShipping: true });
        await api()
            .post('/cart/items')
            .set('Authorization', bearer)
            .send({ productId: String(heavy._id), quantity: 1 });

        const response = await api()
            .put('/cart/shipping-method')
            .set('Authorization', bearer)
            .send({ shippingMethodId: 'express' });

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('CART_SHIPPING_METHOD_WEIGHT');
    });

    it('matches the error contract for a malformed body', async () => {
        const { bearer } = await authenticateWithCart();
        const response = await api()
            .put('/cart/shipping-method')
            .set('Authorization', bearer)
            .send({});

        expect(response.status).toBe(422);
    });
});

describe('DELETE /cart/items/{productId}', () => {
    it('matches the contract when removing an item', async () => {
        const { bearer, product } = await authenticateWithCart();
        const response = await api()
            .delete(`/cart/items/${String(product._id)}`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(0);
    });

    it('matches the error contract for a malformed product id', async () => {
        const { bearer } = await authenticateAs('user');

        const response = await api().delete('/cart/items/not-an-id').set('Authorization', bearer);

        // A path id: the same 404 copy a product that is not in the cart gets.
        expect(response.status).toBe(404);
        expect(response.body.errors[0].message).toBe(t('cart.item-not-found'));
    });
});

describe('GET /cart/summary', () => {
    it('matches the contract for an empty cart', async () => {
        const { bearer } = await authenticateAs('user');
        const response = await api().get('/cart/summary').set('Authorization', bearer);

        expect(response.status).toBe(200);
    });

    it('matches the contract for a cart holding items', async () => {
        const { bearer } = await authenticateWithCart();
        const response = await api().get('/cart/summary').set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.itemsCount).toBe(1);
    });

    /**
     * `currency` is now required on the summary, empty cart included — the automatic
     * contract check already enforces this; asserted directly too, since a required-but-empty
     * string would still satisfy the schema.
     */
    it('always carries the shop currency, even on an empty cart', async () => {
        const { bearer } = await authenticateAs('user');
        const response = await api().get('/cart/summary').set('Authorization', bearer);

        expect(response.body.currency).toBe('EUR');
    });
});

describe('POST /cart/checkout', () => {
    it('matches the contract when the cart becomes an order', async () => {
        const { bearer } = await authenticateWithCart();
        await api()
            .put('/cart/shipping-method')
            .set('Authorization', bearer)
            .send({ shippingMethodId: 'pickup' });
        const response = await checkoutAs(bearer);

        /**
         * `data` is the created order itself, as `POST /orders` answers it — not a
         * wrapper — and `Location` names it.
         */
        expect(response.status).toBe(201);
        expect(response.body.items).toHaveLength(1);
        expect(response.body.order).toBeUndefined();
        expect(response.body.termsVersion).toEqual(expect.any(String));
        expect(response.headers.location).toBe(`/orders/${String(response.body.id)}`);
        // The order's real tag, named by `Content-Location`, so its first edit needs no read.
        expect(response.headers.etag).toEqual(expect.any(String));
        expect(response.headers['content-location']).toBe(`/orders/${String(response.body.id)}`);
    });

    /**
     * Before the checkout route carried `idempotencyKey`, a retry after a lost response saw
     * the (by-then-empty) cart and answered `CART_EMPTY` instead of the order the first attempt
     * actually placed — the buyer's own cart write cost them the order. The stock read pins the
     * other half: a replayed request must not reserve the basket a second time.
     */
    it('replays the same order for a checkout retried with the same Idempotency-Key', async () => {
        const { bearer, product } = await authenticateWithCart(2);
        await api()
            .put('/cart/shipping-method')
            .set('Authorization', bearer)
            .send({ shippingMethodId: 'pickup' });

        // The count is a stock reader's to see, on the stock board.
        const { bearer: stockReader } = await authenticateAs('admin');
        const before = await api()
            .get(`/inventory/levels/${String(product._id)}`)
            .set('Authorization', stockReader);
        // Both calls send the same body: a replay is only a replay for an identical request.
        const requestBody = { expectedTotal: await shownTotal(bearer) };

        const first = await checkoutAs(bearer, requestBody, {
            'Idempotency-Key': 'checkout-replay-key-1'
        });
        expect(first.status).toBe(201);

        /**
         * Without `idempotencyKey`, this second call would hit the now-empty cart and answer
         * `CART_EMPTY` instead of replaying — see this test's own docblock.
         */
        const second = await checkoutAs(bearer, requestBody, {
            'Idempotency-Key': 'checkout-replay-key-1'
        });

        expect(second.status).toBe(201);
        expect(second.headers['idempotent-replayed']).toBe('true');
        expect(second.body).toEqual(first.body);

        // One order, not two.
        const orders = await api().get('/orders').set('Authorization', bearer);
        expect(orders.body.items).toHaveLength(1);

        // The basket's stock was reserved once, not twice, by the replay.
        const after = await api()
            .get(`/inventory/levels/${String(product._id)}`)
            .set('Authorization', stockReader);
        expect(after.body.available).toBe(before.body.available - 2);
    });

    /**
     * The controller cast `request.body` instead of parsing it against the contract, so
     * `notes` — a field the contract has always declared — never reached the order.
     */
    it('wires notes through to the order', async () => {
        const { bearer } = await authenticateWithCart();
        await api()
            .put('/cart/shipping-method')
            .set('Authorization', bearer)
            .send({ shippingMethodId: 'pickup' });
        const response = await checkoutAs(bearer, { notes: 'Leave with the concierge' });

        expect(response.status).toBe(201);
        expect(response.body.notes).toBe('Leave with the concierge');
    });

    it('matches the error contract for an unrecognised payment method value', async () => {
        const { bearer } = await authenticateWithCart();
        const response = await checkoutAs(bearer, { paymentMethod: 'crypto' });

        expect(response.status).toBe(422);
    });

    /**
     * `pickup.requiresAddress` is false — it ships to nobody, so naming an address for it is a
     * client error, not a lookup that might resolve.
     */
    it('matches the error contract for an addressId sent with a method that needs none', async () => {
        const { bearer } = await authenticateWithCart();
        const address = await api().post('/account/addresses').set('Authorization', bearer).send({
            fullName: 'Ada Lovelace',
            street: 'Via Roma 1',
            city: 'Modena',
            zip: '41121',
            country: 'IT'
        });
        const addressId = address.body.id as string;

        await api()
            .put('/cart/shipping-method')
            .set('Authorization', bearer)
            .send({ shippingMethodId: 'pickup' });
        const response = await checkoutAs(bearer, { addressId });

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('CART_ADDRESS_NOT_APPLICABLE');
    });

    /**
     * `NODE_SHIP_TO_COUNTRIES` defaults to the shop's own country alone (`IT` in tests) — a
     * courier method resolving to an address outside it is refused before anything is written.
     */
    it('matches the error contract for an address outside the configured ship-to list', async () => {
        const { bearer } = await authenticateWithCart();
        const address = await api().post('/account/addresses').set('Authorization', bearer).send({
            fullName: 'Ada Lovelace',
            street: '1 Kings Road',
            city: 'London',
            zip: 'SW1A 1AA',
            country: 'GB'
        });
        const addressId = address.body.id as string;

        await api()
            .put('/cart/shipping-method')
            .set('Authorization', bearer)
            .send({ shippingMethodId: 'standard' });
        const response = await checkoutAs(bearer, { addressId });

        expect(response.status).toBe(422);
        expect(response.body.errors[0].code).toBe('CART_SHIP_TO_COUNTRY_NOT_SUPPORTED');
    });

    it('a pickup method needing no address is never blocked by the shopper own country', async () => {
        const { bearer } = await authenticateWithCart();
        /**
         * The caller's default address is outside the ship-to list — irrelevant to pickup, which
         * resolves no shipping address at all, and to billing, which the list does not bind.
         */
        await api().post('/account/addresses').set('Authorization', bearer).send({
            fullName: 'Ada Lovelace',
            street: '1 Kings Road',
            city: 'London',
            zip: 'SW1A 1AA',
            country: 'GB',
            default: true
        });

        await api()
            .put('/cart/shipping-method')
            .set('Authorization', bearer)
            .send({ shippingMethodId: 'pickup' });
        const response = await checkoutAs(bearer);

        expect(response.status).toBe(201);
    });

    /**
     * The order answers both addresses: billing on every checkout order, shipping only when a
     * line ships to an address.
     */
    it('answers a billingAddress on a pickup order and no shippingAddress', async () => {
        const { bearer } = await authenticateWithCart();
        await api()
            .put('/cart/shipping-method')
            .set('Authorization', bearer)
            .send({ shippingMethodId: 'pickup' });
        const response = await checkoutAs(bearer);

        expect(response.status).toBe(201);
        expect(response.body.billingAddress).toMatchObject({ street: 'Via Roma 1' });
        expect(response.body.shippingAddress).toBeUndefined();
    });

    it('bills the address named by billingAddressId and ships to the default', async () => {
        const { bearer } = await authenticateWithCart();
        const office = await api().post('/account/addresses').set('Authorization', bearer).send({
            fullName: 'Ada Lovelace',
            street: 'Via Milano 2',
            city: 'Modena',
            zip: '41122',
            country: 'IT'
        });
        await api()
            .put('/cart/shipping-method')
            .set('Authorization', bearer)
            .send({ shippingMethodId: 'standard' });
        const response = await checkoutAs(bearer, {
            billingAddressId: office.body.id as string
        });

        expect(response.status).toBe(201);
        expect(response.body.shippingAddress.street).toBe('Via Roma 1');
        expect(response.body.billingAddress.street).toBe('Via Milano 2');
    });

    it('matches the error contract for a checkout with no billing address to use', async () => {
        const { bearer } = await authenticateAs('user');
        const digital = await createProduct({ requiresShipping: false });
        await api()
            .post('/cart/items')
            .set('Authorization', bearer)
            .send({ productId: String(digital._id), quantity: 1 });
        const response = await checkoutAs(bearer);

        expect(response.status).toBe(422);
        expect(response.body.errors[0]).toMatchObject({
            code: 'CART_BILLING_ADDRESS_REQUIRED',
            details: { field: 'billingAddressId' }
        });
    });

    it('empties the cart on success', async () => {
        const { bearer } = await authenticateWithCart();
        await api()
            .put('/cart/shipping-method')
            .set('Authorization', bearer)
            .send({ shippingMethodId: 'pickup' });
        await checkoutAs(bearer);
        const response = await api().get('/cart').set('Authorization', bearer);

        expect(response.body.items).toHaveLength(0);
    });

    /**
     * 409, not 422: an empty cart is a state conflict, not a malformed request. The spec did not
     * declare it until this suite was written — the implementation has answered 409 all along.
     */
    it('matches the error contract for an empty cart', async () => {
        const { bearer } = await authenticateAs('user');
        const response = await checkoutAs(bearer);

        expect(response.status).toBe(409);
    });

    it('matches the error contract when a line exceeds the shelf', async () => {
        const { bearer } = await authenticateAs('user');
        const scarce = await createProduct({ onHand: 10 });
        await api()
            .post('/cart/items')
            .set('Authorization', bearer)
            .send({ productId: String(scarce._id), quantity: 2 });
        await forceStockLevel(scarce._id, 1, 0);

        const response = await checkoutAs(bearer);

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('CART_INSUFFICIENT_STOCK');
        /**
         * The refusal has to be actionable over the wire, not just in the service: which line, how
         * much was asked for and how many can be bought: the shopper's own number.
         * `ErrorItem.details` is `additionalProperties: true`, so this rides the existing contract
         * rather than widening it.
         */
        expect(response.body.errors[0].details.lines).toEqual([
            {
                productId: String(scarce._id),
                title: expect.any(String),
                requested: 2,
                quantityAvailable: 1
            }
        ]);
    });

    it('matches the error contract for an unoffered payment method', () =>
        /**
         * Explicitly unset: `tests/support/setup-environment.ts` configures transfer for the whole worker, so
         * "this deployment offers no transfer" is a state this case has to create.
         */
        withEnvironmentOverrides(
            { NODE_BANK_TRANSFER_BENEFICIARY: undefined, NODE_BANK_TRANSFER_IBAN: undefined },
            async () => {
                const { bearer } = await authenticateWithCart();

                const response = await checkoutAs(bearer, { paymentMethod: 'bank_transfer' });

                expect(response.status).toBe(409);
                expect(response.body.errors[0].code).toBe('CART_PAYMENT_METHOD_NOT_AVAILABLE');
            }
        ));

    /**
     * `paymentMethod` defaults to `card`, so with no card provider a request that names no method
     * is refused exactly as one that names `card`: checkout is off until some method is offered.
     */
    it.each([
        ['names card', { paymentMethod: 'card' }],
        ['names no method', {}]
    ])('refuses a checkout that %s when no card provider is configured', (_case, body) =>
        withEnvironmentOverrides(
            {
                NODE_PAYMENT_PROVIDER: undefined,
                NODE_BANK_TRANSFER_BENEFICIARY: undefined,
                NODE_BANK_TRANSFER_IBAN: undefined
            },
            async () => {
                const { bearer } = await authenticateWithCart();

                const response = await checkoutAs(bearer, body);

                expect(response.status).toBe(409);
                expect(response.body.errors[0].code).toBe('CART_PAYMENT_METHOD_NOT_AVAILABLE');
            }
        )
    );

    /**
     * The instructions are the payment's: the order is placed first, `order.created` opens the
     * transfer payment, and the buyer reads the instructions off it.
     */
    it('matches the contract for a bank_transfer checkout, whose payment then carries the instructions', () =>
        withEnvironmentOverrides({ NODE_BANK_TRANSFER_BENEFICIARY: 'Guebbit Shop' }, () =>
            withEnvironmentOverrides(
                { NODE_BANK_TRANSFER_IBAN: 'DE89370400440532013000' },
                async () => {
                    const { bearer } = await authenticateWithCart();

                    await api()
                        .put('/cart/shipping-method')
                        .set('Authorization', bearer)
                        .send({ shippingMethodId: 'pickup' });
                    const response = await checkoutAs(bearer, { paymentMethod: 'bank_transfer' });
                    await settleOutboxNudges();

                    expect(response.status).toBe(201);
                    expect(response.body.paymentMethod).toBe('bank_transfer');
                    expect(response.body.payBy).toEqual(expect.any(String));
                    expect(response.body).not.toHaveProperty('transferInstructions');
                    const payment = await api()
                        .get(`/orders/${String(response.body.id)}/payments`)
                        .set('Authorization', bearer);
                    expect(payment.status).toBe(200);
                    expect(payment.body.items[0].nextAction).toEqual({
                        type: 'bank_transfer',
                        beneficiary: 'Guebbit Shop',
                        // Grouped into 4s for display — see `bankTransferIbanFriendly`.
                        iban: 'DE89 3704 0044 0532 0130 00',
                        /**
                         * The exact RF code is `buildReference`'s own concern
                         * (`payments/tests/unit/transfer-reference.test.ts`) — this pins its shape.
                         */
                        reference: expect.stringMatching(/^RF\d{2}[\dA-Z]{19}$/),
                        payBy: response.body.payBy
                    });
                }
            )
        ));
});

describe('POST /cart/reorder', () => {
    it("refills the cart from the caller's own order, quantities included", async () => {
        const { bearer, user } = await authenticateAs('user');
        const keyboard = await createProduct({ title: 'Keyboard' });
        const mouse = await createProduct({ title: 'Mouse' });
        const order = await createOrder(user, [toOrderItem(keyboard, 2), toOrderItem(mouse, 1)]);

        const response = await api()
            .post('/cart/reorder')
            .set('Authorization', bearer)
            .send({ orderId: String(order._id) });

        expect(response.status).toBe(200);
        // Ids, not counts: the cart must hold exactly the order's products.
        const items: { productId: string; quantity: number }[] = response.body.cart.items;
        expect(items.map(({ productId }) => productId).toSorted()).toEqual(
            [String(keyboard._id), String(mouse._id)].toSorted()
        );
        expect(response.body.cart.summary.totalQuantity).toBe(3);
        expect(
            response.body.lines.map(({ requested, resulting }: Record<string, number>) => [
                requested,
                resulting
            ])
        ).toEqual([
            [2, 2],
            [1, 1]
        ]);
    });

    it('adds on top of what the cart already holds', async () => {
        const { bearer, user } = await authenticateAs('user');
        const product = await createProduct();
        const seeded = await api()
            .post('/cart/items')
            .set('Authorization', bearer)
            .send({ productId: String(product._id), quantity: 2 });
        expect(seeded.status).toBe(200);

        // The same product arrives again via a reorder of an old order holding 3 of it.
        const order = await createOrder(user, [toOrderItem(product, 3)]);

        const response = await api()
            .post('/cart/reorder')
            .set('Authorization', bearer)
            .send({ orderId: String(order._id) });

        expect(response.status).toBe(200);
        expect(response.body.cart.summary.totalQuantity).toBe(5);
        expect(response.body.lines).toMatchObject([
            { requested: 3, resulting: 5, reason: 'summed' }
        ]);
    });

    it('reports a line clamped at the per-line cap as capped, not as added', async () => {
        const { bearer, user } = await authenticateAs('user');
        const product = await createProduct();
        // The default per-line cap is 10: the cart holds 8, the order asks for 5 more.
        const seeded = await api()
            .post('/cart/items')
            .set('Authorization', bearer)
            .send({ productId: String(product._id), quantity: 8 });
        expect(seeded.status).toBe(200);
        const order = await createOrder(user, [toOrderItem(product, 5)]);

        const response = await api()
            .post('/cart/reorder')
            .set('Authorization', bearer)
            .send({ orderId: String(order._id) });

        expect(response.status).toBe(200);
        expect(response.body.lines).toMatchObject([
            { productId: String(product._id), requested: 5, resulting: 10, reason: 'capped' }
        ]);
    });

    it('reports a line already at the cap as capped with nothing added', async () => {
        const { bearer, user } = await authenticateAs('user');
        const product = await createProduct();
        const kept = await createProduct({ title: 'Kept' });
        const seeded = await api()
            .post('/cart/items')
            .set('Authorization', bearer)
            .send({ productId: String(product._id), quantity: 10 });
        expect(seeded.status).toBe(200);
        const order = await createOrder(user, [toOrderItem(product, 1), toOrderItem(kept, 1)]);

        const response = await api()
            .post('/cart/reorder')
            .set('Authorization', bearer)
            .send({ orderId: String(order._id) });

        expect(response.status).toBe(200);
        expect(response.body.lines).toMatchObject([
            { productId: String(product._id), requested: 1, resulting: 10, reason: 'capped' },
            { productId: String(kept._id), requested: 1, resulting: 1 }
        ]);
    });

    it('skips products that have left the public catalogue and lands the rest', async () => {
        const { bearer, user } = await authenticateAs('user');
        const alive = await createProduct({ title: 'Alive' });
        const retired = await createProduct({ title: 'Retired', active: false });
        const order = await createOrder(user, [toOrderItem(alive, 1), toOrderItem(retired, 4)]);

        const response = await api()
            .post('/cart/reorder')
            .set('Authorization', bearer)
            .send({ orderId: String(order._id) });

        expect(response.status).toBe(200);
        const items: { productId: string }[] = response.body.cart.items;
        expect(items.map(({ productId }) => productId)).toEqual([String(alive._id)]);
        expect(response.body.lines).toMatchObject([
            { productId: String(alive._id), resulting: 1 },
            { productId: String(retired._id), requested: 4, resulting: 0, reason: 'removed' }
        ]);
    });

    it('adds what the shelf holds and warns when the order asked for more', async () => {
        const { bearer, user } = await authenticateAs('user');
        const scarce = await createProduct({ onHand: 2 });
        const order = await createOrder(user, [toOrderItem(scarce, 5)]);

        const response = await api()
            .post('/cart/reorder')
            .set('Authorization', bearer)
            .send({ orderId: String(order._id) });

        expect(response.status).toBe(200);
        expect(response.body.cart.summary.totalQuantity).toBe(2);
        expect(response.body.lines).toEqual([
            { productId: String(scarce._id), requested: 5, resulting: 2 }
        ]);
        expect(response.body.warnings).toEqual([
            {
                code: 'MERCHANDISE_NOT_ENOUGH_STOCK',
                productId: String(scarce._id),
                requested: 5,
                resulting: 2
            }
        ]);
    });

    it('answers 200 with an out-of-stock warning when every line is sold out: sold out is not removed', async () => {
        const { bearer, user } = await authenticateAs('user');
        const soldOut = await createProduct({ onHand: 3 });
        const order = await createOrder(user, [toOrderItem(soldOut, 2)]);
        await forceStockLevel(soldOut._id, 0, 0);

        const response = await api()
            .post('/cart/reorder')
            .set('Authorization', bearer)
            .send({ orderId: String(order._id) });

        // The contract reserves 409 REORDER_UNAVAILABLE for lines that left the catalogue.
        expect(response.status).toBe(200);
        expect(response.body.cart.items).toHaveLength(0);
        expect(response.body.lines).toEqual([
            { productId: String(soldOut._id), requested: 2, resulting: 0 }
        ]);
        expect(response.body.warnings).toEqual([
            {
                code: 'MERCHANDISE_OUT_OF_STOCK',
                productId: String(soldOut._id),
                requested: 2,
                resulting: 0
            }
        ]);
    });

    it('answers 409 when nothing on the order is still available', async () => {
        const { bearer, user } = await authenticateAs('user');
        const retired = await createProduct({ title: 'Retired', active: false });
        const order = await createOrder(user, [toOrderItem(retired, 1)]);

        const response = await api()
            .post('/cart/reorder')
            .set('Authorization', bearer)
            .send({ orderId: String(order._id) });

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('REORDER_UNAVAILABLE');
    });

    it("answers 404 for another user's order — no existence leak", async () => {
        const owner = await createUser({ email: 'owner@example.com', username: 'admin' });
        const product = await createProduct();
        const order = await createOrder(owner, [toOrderItem(product, 1)]);
        const { bearer } = await authenticateAs('user');

        const response = await api()
            .post('/cart/reorder')
            .set('Authorization', bearer)
            .send({ orderId: String(order._id) });

        expect(response.status).toBe(404);
    });

    it('answers 422 naming orderId for a malformed order id: it is a body field, not a URL', async () => {
        const { bearer } = await authenticateAs('user');

        const response = await api()
            .post('/cart/reorder')
            .set('Authorization', bearer)
            .send({ orderId: 'not-an-id' });

        expect(response.status).toBe(422);
        expect(response.body.errors[0].details.field).toBe('orderId');
    });

    it('answers 422 for a request with no orderId', async () => {
        const { bearer } = await authenticateAs('user');

        const response = await api().post('/cart/reorder').set('Authorization', bearer).send({});

        expect(response.status).toBe(422);
    });
});

describe('POST /cart/checkout — refused first, challenged second', () => {
    afterEach(() => jest.useRealTimers());

    it('answers an unverified account with a stale session 403 EMAIL_NOT_VERIFIED, not a password prompt', async () => {
        const bearer = await staleBearerFor(await createUser(), 'critical');

        const response = await api().post('/cart/checkout').set('Authorization', bearer).send({});

        expect(response.status).toBe(403);
        expect(response.body.errors[0].code).toBe('EMAIL_NOT_VERIFIED');
    });
});

/** The same id, typed in capitals; a letterless one would pass untouched and prove nothing. */
const capitals = (id: string) => {
    expect(id.toUpperCase()).not.toBe(id);
    return id.toUpperCase();
};

describe('an id typed in capitals', () => {
    it('adds the product to the cart as the stored id does, and the two lines are one', async () => {
        const { bearer } = await authenticateAs('user');
        const product = await createProduct();
        const id = String(product._id);

        const typed = await api()
            .post('/cart/items')
            .set('Authorization', bearer)
            .send({ productId: capitals(id), quantity: 2 });
        const stored = await api()
            .post('/cart/items')
            .set('Authorization', bearer)
            .send({ productId: id, quantity: 1 });

        expect(typed.status).toBe(200);
        expect(typed.body.warnings).toBeUndefined();
        expect(typed.body.items).toHaveLength(1);
        expect(stored.body.items).toHaveLength(1);
        expect(stored.body.summary.totalQuantity).toBe(3);
    });

    it('names the order it refills from under its stored id in the audit row', async () => {
        const auditSpy = jest.spyOn(auditLogger, 'log').mockImplementation(() => auditLogger);
        try {
            const { bearer, user } = await authenticateAs('user');
            const keyboard = await createProduct({ title: 'Keyboard' });
            const order = await createOrder(user, [toOrderItem(keyboard, 1)]);

            const response = await api()
                .post('/cart/reorder')
                .set('Authorization', bearer)
                .send({ orderId: capitals(String(order._id)) });

            expect(response.status).toBe(200);
            const audited = auditSpy.mock.calls
                .map((call: unknown[]) => call[2] as { action: string; metadata?: object })
                .filter((entry) => entry.action === 'user.cart.reordered')
                .map((entry) => (entry.metadata as { order_id?: string }).order_id);
            expect(audited).toEqual([String(order._id)]);
        } finally {
            auditSpy.mockRestore();
        }
    });

    it('checks out to the address named by addressId and billingAddressId', async () => {
        const { bearer } = await authenticateWithCart();
        const office = await api().post('/account/addresses').set('Authorization', bearer).send({
            fullName: 'Ada Lovelace',
            street: 'Via Milano 2',
            city: 'Modena',
            zip: '41122',
            country: 'IT'
        });
        await api()
            .put('/cart/shipping-method')
            .set('Authorization', bearer)
            .send({ shippingMethodId: 'standard' });
        const addressId = capitals(office.body.id as string);

        const response = await checkoutAs(bearer, { addressId, billingAddressId: addressId });

        expect(response.status).toBe(201);
        expect(response.body.shippingAddress.street).toBe('Via Milano 2');
        expect(response.body.billingAddress.street).toBe('Via Milano 2');
    });
});
