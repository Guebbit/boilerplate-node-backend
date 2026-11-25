/**
 * @module
 * Contract tests for /orders. This resource is why the contract suite exists: the list endpoint
 * returned `totalItems`/`totalQuantity`/`totalPrice` while `openapi.yaml` required a single
 * `total`, and `GET /orders/{id}` answered a different shape per caller role — nothing caught
 * either because no test crossed HTTP. Both role branches of `getById` are asserted below for
 * that reason.
 */
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs, authenticateAsRole, loginBearer } from '@tests/http';
import { createProduct } from '@modules/products/tests/factories';
import { createOrder, toOrderItem } from '@modules/orders/tests/factories';
import { createUser } from '@modules/users/tests/factories';
import { orderEventModel, orderModel } from '../../model';
import { toObjectId } from '@infrastructure/persistence/create-repository';
import { orderRepository } from '../../repository';
import { markPaid } from '../../friends/payments';
import { OrderStatus } from '@types';
import { freezeDate, advanceDate } from '@tests/clock';
import { reauthWindowSeconds } from '@kernel/config';

setupTestDb();

/** An order with real lines — the download-scope suite is `invoicing`'s own, not this file's. */
const seedOrderFor = async (user: Parameters<typeof createOrder>[0], status?: OrderStatus) => {
    const product = await createProduct();
    return createOrder(user, [toOrderItem(product, 2)], status ? { status } : undefined);
};

describe('GET /orders — the filters it now publishes', () => {
    /**
     * `status` was applied by the repository and named nowhere in the contract, so a generated
     * client had no way to know it worked. (`notes` is encrypted at rest, so it is not filterable.)
     */
    it('narrows by status', async () => {
        const { bearer, user } = await authenticateAs('admin');
        const product = await createProduct();
        const paid = await createOrder(user, [toOrderItem(product, 1)]);
        await createOrder(user, [toOrderItem(product, 1)]);
        /**
         * Reached through the transition rather than written into the column: a status the
         * application cannot arrive at is not one worth filtering for.
         */
        await orderRepository.updateStatusIfIn(String(paid._id), ['pending'], 'paid');

        const byStatus = await api().get('/orders?status=paid').set('Authorization', bearer);
        expect(byStatus.status).toBe(200);
        expect(byStatus.body.items.map((o: { id: string }) => o.id)).toEqual([String(paid._id)]);
    });

    /**
     * The bug this pins: `display:Order` is held by name, not through the scope wildcard a
     * moderator never holds — asking for the wildcard alone silently dropped this filter for
     * them, so a moderator narrowing to one customer's orders got everyone's instead.
     */
    it("honours a moderator's userId filter, not just an admin's", async () => {
        const { bearer } = await authenticateAsRole('moderator');
        const product = await createProduct();
        const userA = await createUser({ email: 'user-a@example.com', username: 'user-a' });
        const userB = await createUser({ email: 'user-b@example.com', username: 'user-b' });
        const orderA = await createOrder(userA, [toOrderItem(product, 1)]);
        await createOrder(userB, [toOrderItem(product, 1)]);

        const response = await api()
            .get(`/orders?userId=${String(userA._id)}`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items.map((o: { id: string }) => o.id)).toEqual([String(orderA._id)]);
    });

    /**
     * `id` is a batch filter now — Tier A. `userId`/`productId` were deliberately left scalar, so
     * a repeated key there must still 422 rather than silently reading the first value.
     */
    it('filters by a batch of ids, and still 422s a repeated userId — the filter that stayed scalar', async () => {
        const { bearer, user } = await authenticateAs('admin');
        const product = await createProduct();
        const target = await createOrder(user, [toOrderItem(product, 1)]);
        await createOrder(user, [toOrderItem(product, 1)]);

        const byId = await api()
            .get(`/orders?id=${String(target._id)}`)
            .set('Authorization', bearer);
        expect(byId.status).toBe(200);
        expect(byId.body.items.map((o: { id: string }) => o.id)).toEqual([String(target._id)]);

        const repeatedUserId = await api()
            .get('/orders?userId=a&userId=b')
            .set('Authorization', bearer);
        expect(repeatedUserId.status).toBe(422);
    });
});

describe('GET /orders', () => {
    it('matches the contract for an unrestricted caller', async () => {
        const { bearer, user } = await authenticateAs('admin');
        await seedOrderFor(user);
        const response = await api().get('/orders').set('Authorization', bearer);

        expect(response.status).toBe(200);
    });

    it('matches the contract for a scoped caller, limited to their own orders', async () => {
        const { bearer, user } = await authenticateAs('user');
        const own = await seedOrderFor(user);
        // Someone else's order in the same collection: the scope is only proven by its absence.
        const stranger = await createUser({ email: 'stranger@example.com', username: 'stranger' });
        await seedOrderFor(stranger);

        const response = await api().get('/orders').set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items.map((o: { id: string }) => o.id)).toEqual([String(own._id)]);
        expect(response.body.meta.totalItems).toBe(1);
    });

    /**
     * `deleted=only` is a staff view: if the flag outlived the caller's scope, a customer would be
     * listing soft-deleted orders, which hold other people's personal data.
     */
    it('ignores deleted=only for a customer, whose scope has no soft-deleted rows to show', async () => {
        const { bearer, user } = await authenticateAs('user');
        const stranger = await createUser({ email: 'stranger@example.com', username: 'stranger' });
        const product = await createProduct();
        await createOrder(user, [toOrderItem(product, 1)], { deletedAt: new Date().toISOString() });
        await createOrder(stranger, [toOrderItem(product, 1)], {
            deletedAt: new Date().toISOString()
        });

        const response = await api().get('/orders?deleted=only').set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toEqual([]);
    });

    it('lists a list item: the table’s fields, none of the order’s personal data or lines', async () => {
        const { bearer, user } = await authenticateAs('admin');
        const order = await seedOrderFor(user);
        const response = await api().get('/orders').set('Authorization', bearer);
        const [item] = response.body.items;

        expect(item.id).toBe(String(order._id));
        expect(Number(item.totalPrice)).toBeGreaterThan(0);
        expect(item).toHaveProperty('actions');
        for (const hidden of [
            'email',
            'userId',
            'items',
            'shippingAddress',
            'billingAddress',
            'notes'
        ]) {
            expect(item).not.toHaveProperty(hidden);
        }
    });

    it('lists live orders when `deleted` is absent, and the soft-deleted ones for only or include', async () => {
        const { bearer, user } = await authenticateAs('admin');
        const product = await createProduct();
        const live = await createOrder(user, [toOrderItem(product, 1)]);
        const gone = await createOrder(user, [toOrderItem(product, 1)], {
            deletedAt: new Date().toISOString()
        });
        const idsOf = (query: string) =>
            api()
                .get(`/orders${query}`)
                .set('Authorization', bearer)
                .then((response) => (response.body.items as { id: string }[]).map(({ id }) => id));

        const absent = await idsOf('');
        const only = await idsOf('?deleted=only');
        const both = await idsOf('?deleted=include');

        expect(absent).toEqual([String(live._id)]);
        expect(only).toEqual([String(gone._id)]);
        expect(both.toSorted()).toEqual([String(live._id), String(gone._id)].toSorted());
    });

    it('answers a customer’s own list in the same shape', async () => {
        const { bearer, user } = await authenticateAs('user');
        await seedOrderFor(user);
        const response = await api().get('/orders').set('Authorization', bearer);

        expect(response.body.items[0]).not.toHaveProperty('shippingAddress');
        expect(response.body.items[0]).toHaveProperty('orderNumber');
    });

    it('keeps the three totals and the address on the order read itself', async () => {
        const { bearer, user } = await authenticateAs('admin');
        const order = await seedOrderFor(user);
        const response = await api()
            .get(`/orders/${String(order._id)}`)
            .set('Authorization', bearer);

        expect(response.body.totalItems).toBe(1);
        expect(response.body.totalQuantity).toBe(2);
        expect(response.body).toHaveProperty('email');
    });
});

describe('GET /orders/{id}', () => {
    /**
     * Both roles resolve through the identical `findByIdScoped` query now (an empty scope for
     * the unrestricted caller is a no-op filter addition) — asserted against the contract
     * separately anyway, since the AUTHORIZATION each role gets is still role-specific even
     * though the query shape isn't.
     */
    it('matches the contract on the unscoped path', async () => {
        const { bearer, user } = await authenticateAs('admin');
        const order = await seedOrderFor(user);
        const response = await api()
            .get(`/orders/${String(order._id)}`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
    });

    it('matches the contract on the scoped path', async () => {
        const { bearer, user } = await authenticateAs('user');
        const order = await seedOrderFor(user);
        const response = await api()
            .get(`/orders/${String(order._id)}`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
    });

    /**
     * One case per role: both run the identical query, but `requireId` is what keeps a malformed
     * id at 404 rather than the 422 `databaseErrorInterpreter` would otherwise give a `BSONError`
     * — see `get-order.ts`. Both roles need their own case, or a regression that skips the
     * check on either route has nothing to catch it.
     */
    it.each([['admin'], ['user']] as const)(
        '404s on a malformed id for a %s caller',
        async (role) => {
            const { bearer } = await authenticateAs(role);

            const response = await api().get('/orders/not-an-id').set('Authorization', bearer);

            expect(response.status).toBe(404);
        }
    );
});

describe('POST /orders/{id}/cancel', () => {
    it('lets the owner cancel a pending order, one case per role — user', async () => {
        const { bearer, user } = await authenticateAs('user');
        const order = await seedOrderFor(user);

        const response = await api()
            .post(`/orders/${String(order._id)}/cancel`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.status).toBe('canceled');
    });

    it("lets an unrestricted caller cancel someone else's pending order", async () => {
        const { user: owner } = await authenticateAs('user');
        const order = await seedOrderFor(owner);
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .post(`/orders/${String(order._id)}/cancel`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.status).toBe('canceled');
    });

    it('lets an operator cancel an equal’s order, holding the key is the whole rule', async () => {
        const peer = await createUser({ email: 'peer@example.com', username: 'peer' }, 'admin');
        const order = await seedOrderFor(peer);
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .post(`/orders/${String(order._id)}/cancel`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.status).toBe('canceled');
    });

    /**
     * An operator's cancel can refund or keep a paid order's money, so it asks a fresh session; the
     * customer's own cancel, on the same route, is never prompted.
     */
    it('401s REAUTH_REQUIRED for an operator on a stale session, and cancels nothing', async () => {
        freezeDate();
        const { user: owner } = await authenticateAs('user');
        const order = await seedOrderFor(owner);
        const { bearer } = await authenticateAs('admin');
        advanceDate((reauthWindowSeconds('critical') + 1) * 1000);

        const response = await api()
            .post(`/orders/${String(order._id)}/cancel`)
            .set('Authorization', bearer);
        jest.useRealTimers();

        expect(response.status).toBe(401);
        expect(response.body.errors[0].code).toBe('REAUTH_REQUIRED');
        const stored = await orderRepository.findById(String(order._id));
        expect(stored?.status).not.toBe('canceled');
    });

    it('never prompts the buyer cancelling their own order on a stale session', async () => {
        freezeDate();
        const { bearer, user } = await authenticateAs('user');
        const order = await seedOrderFor(user);
        advanceDate((reauthWindowSeconds('critical') + 1) * 1000);

        const response = await api()
            .post(`/orders/${String(order._id)}/cancel`)
            .set('Authorization', bearer);
        jest.useRealTimers();

        expect(response.status).toBe(200);
    });

    it("answers 404 for another user's order — same as an invented id, no existence leak", async () => {
        const { user: owner } = await authenticateAs('user');
        const order = await seedOrderFor(owner);

        const stranger = await createUser({ email: 'stranger@example.com', username: 'stranger' });
        const response = await api()
            .post(`/orders/${String(order._id)}/cancel`)
            .set('Authorization', await loginBearer(stranger.email));

        expect(response.status).toBe(404);
    });

    it('matches the error contract for an order past pending', async () => {
        const { bearer, user } = await authenticateAs('user');
        const order = await seedOrderFor(user);
        await orderRepository.updateStatusIfIn(String(order._id), ['pending'], 'shipped');

        const response = await api()
            .post(`/orders/${String(order._id)}/cancel`)
            .set('Authorization', bearer);

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('ORDER_NOT_CANCELABLE');
    });

    it('a second cancel is a 409, not a double write', async () => {
        const { bearer, user } = await authenticateAs('user');
        const order = await seedOrderFor(user);

        const first = await api()
            .post(`/orders/${String(order._id)}/cancel`)
            .set('Authorization', bearer);
        const second = await api()
            .post(`/orders/${String(order._id)}/cancel`)
            .set('Authorization', bearer);

        expect(first.status).toBe(200);
        expect(second.status).toBe(409);
    });

    /**
     * `refund` decides whether money goes back. Read raw, the string `"false"` is truthy and a
     * misspelt key is ignored — both refunded. Neither may reach the service.
     */
    it.each([
        ['a string where the boolean goes', { refund: 'false' }],
        ['a key the contract does not declare', { refnd: false }]
    ])('refuses %s with a 422 and leaves the order alone', async (_label, body) => {
        const { bearer, user } = await authenticateAs('admin');
        const order = await seedOrderFor(user);

        const response = await api()
            .post(`/orders/${String(order._id)}/cancel`)
            .set('Authorization', bearer)
            .send(body);

        expect(response.status).toBe(422);
        const stored = await orderRepository.findById(String(order._id));
        expect(stored?.status).toBe('pending');
    });
});

describe('POST /orders/{id}/override-status', () => {
    /**
     * The bug this pins: the order carried its `statusOverrides` history straight through
     * `additionalProperties: false`'s check with nothing to catch it, because no contract test
     * ever sent a request through this route at all — the owner's admin's `actorUserId` and
     * free-text `reason` leaked into every serialized order, this response included.
     */
    it('matches the contract and never leaks the override history onto the order it returns', async () => {
        const { bearer, user } = await authenticateAs('admin');
        const order = await seedOrderFor(user);
        await orderRepository.updateStatusIfIn(String(order._id), ['pending'], 'paid');

        const response = await api()
            .post(`/orders/${String(order._id)}/override-status`)
            .set('Authorization', bearer)
            .send({ to: 'processing', reason: 'paid offline, forcing it forward' });

        expect(response.status).toBe(200);
        expect(response.body.status).toBe('processing');
        expect(response.body.statusOverrides).toBeUndefined();
    });
});

/** DELETE is one-way and safe to retry; undoing a soft delete is its own verb. */
describe('POST /orders/{id}/restore', () => {
    it('brings a soft-deleted order back, matching the contract', async () => {
        const { bearer } = await authenticateAs('admin');
        const order = await seedOrderFor(await createUser(), OrderStatus.canceled);
        await api()
            .delete(`/orders/${String(order._id)}`)
            .set('Authorization', bearer);

        const response = await api()
            .post(`/orders/${String(order._id)}/restore`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect((await orderRepository.findById(String(order._id)))!.deletedAt).toBeUndefined();
    });

    it('answers 409 ORDER_NOT_DELETED for an order that is not deleted', async () => {
        const { bearer } = await authenticateAs('admin');
        const order = await seedOrderFor(await createUser());

        const response = await api()
            .post(`/orders/${String(order._id)}/restore`)
            .set('Authorization', bearer);

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('ORDER_NOT_DELETED');
    });

    it('is offered by `actions.restore` on the list row of a hidden order, and only there', async () => {
        const { bearer } = await authenticateAs('admin');
        const hidden = await seedOrderFor(await createUser(), OrderStatus.canceled);
        const live = await seedOrderFor(
            await createUser({ email: 'live@example.com' }),
            OrderStatus.canceled
        );
        await api()
            .delete(`/orders/${String(hidden._id)}`)
            .set('Authorization', bearer);

        const list = await api().get('/orders?deleted=include').set('Authorization', bearer);

        const rows = new Map(
            (list.body.items as { id: string; actions: Record<string, boolean> }[]).map((row) => [
                row.id,
                row.actions
            ])
        );
        expect(rows.get(String(hidden._id))).toMatchObject({ restore: true, delete: false });
        expect(rows.get(String(live._id))).toMatchObject({ restore: false, delete: true });
    });
});

describe('POST /orders/search', () => {
    it("matches the contract for a customer, answering only the caller's own orders", async () => {
        const { bearer, user } = await authenticateAs('user');
        const own = await seedOrderFor(user);
        const stranger = await createUser({ email: 'search-stranger@example.com', username: 'ss' });
        await seedOrderFor(stranger);

        const response = await api()
            .post('/orders/search')
            .set('Authorization', bearer)
            .send({ page: 1, pageSize: 10 });

        expect(response.status).toBe(200);
        expect(response.body.items.map((o: { id: string }) => o.id)).toEqual([String(own._id)]);
    });
});

/**
 * The admin write, addressed by path. `email` is the edit: it is the one field every order
 * carries that no lifecycle rule guards, so the case is about the contract, not the rules.
 */
describe('PUT /orders/{id}', () => {
    it('matches the contract with the id in the path', async () => {
        const { bearer, user } = await authenticateAs('admin');
        const order = await seedOrderFor(user);

        const response = await api()
            .put(`/orders/${String(order._id)}`)
            .set('Authorization', bearer)
            .send({ email: 'billing@example.com' });

        expect(response.status).toBe(200);
        expect(response.body.email).toBe('billing@example.com');
    });

    /**
     * `items`/`userId` are legal on `POST /orders` (create) but not here — rewriting frozen,
     * already-invoiced lines has no safe meaning (see `services/crud.ts`'s `update`), and
     * reassigning the owner belongs to a support tool, not this endpoint. `status` left this body
     * entirely with SH1 — it moves only through an action endpoint now (see the route's own
     * description). `additionalProperties: false` on `ReplaceOrderByIdRequest` is what actually
     * enforces all three; this pins that a real HTTP request hits that refusal, not just the
     * generated Zod schema in isolation.
     */
    it.each(['items', 'userId', 'status'])('rejects a body carrying `%s`', async (field) => {
        const { bearer, user } = await authenticateAs('admin');
        const order = await seedOrderFor(user);
        const extra =
            field === 'items'
                ? { items: [{ productId: String(user._id), quantity: 1 }] }
                : field === 'userId'
                  ? { userId: String(user._id) }
                  : { status: 'processing' };

        const response = await api()
            .put(`/orders/${String(order._id)}`)
            .set('Authorization', bearer)
            .send({ email: 'billing@example.com', ...extra });

        expect(response.status).toBe(422);
        expect(response.type).toBe('application/problem+json');
    });

    /**
     * PUT names the whole resource: `email` is not clearable (an order always has one), so
     * `ReplaceOrderByIdRequest` requires it rather than leaving it optional the way PATCH does.
     */
    it('requires `email` — a replace names the whole resource', async () => {
        const { bearer, user } = await authenticateAs('admin');
        const order = await seedOrderFor(user);

        const response = await api()
            .put(`/orders/${String(order._id)}`)
            .set('Authorization', bearer)
            .send({});

        expect(response.status).toBe(422);
    });
});

describe('PATCH /orders/{id}', () => {
    it('matches the contract with the id in the path', async () => {
        const { bearer, user } = await authenticateAs('admin');
        const order = await seedOrderFor(user);

        const response = await api()
            .patch(`/orders/${String(order._id)}`)
            .set('Authorization', bearer)
            .send({ email: 'billing@example.com' });

        expect(response.status).toBe(200);
        expect(response.body.email).toBe('billing@example.com');
    });

    // Merges: an empty body changes nothing, unlike PUT's whole-resource replace above.
    it('leaves the stored email untouched when the body omits it', async () => {
        const { bearer, user } = await authenticateAs('admin');
        const order = await seedOrderFor(user);

        const response = await api()
            .patch(`/orders/${String(order._id)}`)
            .set('Authorization', bearer)
            .send({});

        expect(response.status).toBe(200);
        expect(response.body.email).toBe(order.email);
    });

    it.each(['items', 'userId', 'status'])('rejects a body carrying `%s`', async (field) => {
        const { bearer, user } = await authenticateAs('admin');
        const order = await seedOrderFor(user);
        const extra =
            field === 'items'
                ? { items: [{ productId: String(user._id), quantity: 1 }] }
                : field === 'userId'
                  ? { userId: String(user._id) }
                  : { status: 'processing' };

        const response = await api()
            .patch(`/orders/${String(order._id)}`)
            .set('Authorization', bearer)
            .send({ email: 'billing@example.com', ...extra });

        expect(response.status).toBe(422);
        expect(response.type).toBe('application/problem+json');
    });
});

describe('DELETE /orders/{id} and DELETE /orders/{id}/hard', () => {
    it('matches the contract for a soft delete', async () => {
        const { bearer, user } = await authenticateAs('admin');
        const order = await seedOrderFor(user, OrderStatus.canceled);

        const response = await api()
            .delete(`/orders/${String(order._id)}`)
            .set('Authorization', bearer);

        expect(response.status).toBe(204);
        const stored = await orderRepository.findById(String(order._id));
        expect(stored?.deletedAt).toBeInstanceOf(Date);
    });

    it('matches the contract for a hard delete of a canceled order, and the row is gone', async () => {
        const { bearer, user } = await authenticateAs('admin');
        const order = await seedOrderFor(user, OrderStatus.canceled);

        const response = await api()
            .delete(`/orders/${String(order._id)}/hard`)
            .set('Authorization', bearer);

        expect(response.status).toBe(204);
        await expect(orderRepository.findById(String(order._id))).resolves.toBeNull();
    });

    it('refuses a hard delete of an open order with 409 ORDER_NOT_CANCELED, and keeps it', async () => {
        const { bearer, user } = await authenticateAs('admin');
        const order = await seedOrderFor(user);

        const response = await api()
            .delete(`/orders/${String(order._id)}/hard`)
            .set('Authorization', bearer);

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('ORDER_NOT_CANCELED');
        await expect(orderRepository.findById(String(order._id))).resolves.not.toBeNull();
    });

    it('matches the error contract for a hard delete of an id nobody holds', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .delete('/orders/65dc8a99604c307b702b5ccc/hard')
            .set('Authorization', bearer);

        expect(response.status).toBe(404);
    });
});

describe('GET /orders — sort', () => {
    it('orders by status through the aggregation, and refuses the derived total', async () => {
        const user = await createUser();
        const product = await createProduct();
        await createOrder(user, [toOrderItem(product, 1)], { status: 'shipped' });
        await createOrder(user, [toOrderItem(product, 1)], { status: 'pending' });
        const { bearer } = await authenticateAs('admin');

        const up = await api().get('/orders?sort=status').set('Authorization', bearer);
        const down = await api().get('/orders?sort=-status').set('Authorization', bearer);
        const refused = await api().get('/orders?sort=totalPrice').set('Authorization', bearer);

        expect(up.body.items.map((order: { status: string }) => order.status)).toEqual([
            'pending',
            'shipped'
        ]);
        expect(down.body.items.map((order: { status: string }) => order.status)).toEqual([
            'shipped',
            'pending'
        ]);
        expect(refused.status).toBe(422);
    });
});

/** A seeded order of a buyer, with one buyer-visible `paid` row an hour back and `notes` staff notes after it. */
const orderWithNotes = async (notes: number) => {
    const staff = await authenticateAs('admin');
    const buyer = await authenticateAsRole('customer');
    const order = await seedOrderFor(buyer.user);
    const id = String(order._id);
    await orderEventModel.create({
        orderId: order._id,
        at: new Date(Date.now() - 3_600_000),
        type: 'paid',
        data: { method: 'card' }
    });
    for (let n = 1; n <= notes; n += 1)
        await api()
            .post(`/orders/${id}/timeline/notes`)
            .set('Authorization', staff.bearer)
            .send({ text: `note ${String(n)}` });
    return { staff, buyer, id };
};

describe('GET /orders/{id}/timeline', () => {
    it('shows staff every row with its actor, and the buyer only theirs, never an actor', async () => {
        const staff = await authenticateAs('admin');
        const buyer = await authenticateAs('user');
        const order = await seedOrderFor(buyer.user);
        const id = String(order._id);
        await markPaid(id, 'card');
        await api()
            .post(`/orders/${id}/override-status`)
            .set('Authorization', staff.bearer)
            .send({ to: 'processing', reason: 'a staff-only reason' });

        const asStaff = await api()
            .get(`/orders/${id}/timeline`)
            .set('Authorization', staff.bearer);
        const asBuyer = await api()
            .get(`/orders/${id}/timeline`)
            .set('Authorization', buyer.bearer);

        expect(asStaff.status).toBe(200);
        expect(
            (asStaff.body.items as { type: string }[]).filter(
                (row) => row.type !== 'invoice_issued'
            )
        ).toMatchObject([
            {
                type: 'status_overridden',
                text: 'a staff-only reason',
                actor: String(staff.user._id)
            },
            { type: 'paid', data: { method: 'card' } }
        ]);
        expect(asBuyer.status).toBe(200);
        /**
         * The invoice row is buyer-visible and lands whenever the async invoice listener finishes,
         * so the buyer's list is "paid, maybe the invoice", never the staff-only override.
         */
        const buyerRows = (asBuyer.body.items as { type: string }[]).filter(
            (row) => row.type !== 'invoice_issued'
        );
        expect(buyerRows).toHaveLength(1);
        expect(buyerRows[0]).toMatchObject({ type: 'paid' });
        for (const row of asBuyer.body.items as object[]) expect(row).not.toHaveProperty('actor');
    });

    it('pages newest first: the last note leads page 1, the oldest row closes the last page', async () => {
        const { staff, id } = await orderWithNotes(3);

        const first = await api()
            .get(`/orders/${id}/timeline?pageSize=2`)
            .set('Authorization', staff.bearer);
        const second = await api()
            .get(`/orders/${id}/timeline?pageSize=2&page=2`)
            .set('Authorization', staff.bearer);

        expect(first.status).toBe(200);
        expect(first.body.meta).toEqual({ page: 1, pageSize: 2, totalItems: 4, totalPages: 2 });
        expect(first.body.items).toMatchObject([{ text: 'note 3' }, { text: 'note 2' }]);
        expect(second.body.items).toMatchObject([{ text: 'note 1' }, { type: 'paid' }]);
    });

    it('counts and pages only the rows the buyer may read', async () => {
        const { buyer, id } = await orderWithNotes(3);
        await orderEventModel.create({
            orderId: toObjectId(id),
            at: new Date(Date.now() - 1_800_000),
            type: 'paid',
            data: { method: 'card' }
        });

        const page = await api()
            .get(`/orders/${id}/timeline?pageSize=1&page=2`)
            .set('Authorization', buyer.bearer);

        // Three staff-only notes sit between the two buyer rows' pages without taking a slot.
        expect(page.status).toBe(200);
        expect(page.body.meta).toEqual({ page: 2, pageSize: 1, totalItems: 2, totalPages: 2 });
        expect(page.body.items).toHaveLength(1);
        expect(page.body.items[0]).toMatchObject({ type: 'paid' });
    });

    it('refuses a pageSize outside 1..100, a page below 1 and an unknown parameter with 422', async () => {
        const { staff, id } = await orderWithNotes(0);
        const statusOf = (query: string) =>
            api()
                .get(`/orders/${id}/timeline?${query}`)
                .set('Authorization', staff.bearer)
                .then(({ status }) => status);

        const statuses = await Promise.all(
            ['pageSize=0', 'pageSize=101', 'page=0', 'sort=at'].map((query) => statusOf(query))
        );

        expect(statuses).toEqual([422, 422, 422, 422]);
    });

    it('answers another buyer with the same 404 as an order that does not exist', async () => {
        const owner = await authenticateAs('user');
        const order = await seedOrderFor(owner.user);
        const stranger = await authenticateAsRole('customer');

        const other = await api()
            .get(`/orders/${String(order._id)}/timeline`)
            .set('Authorization', stranger.bearer);
        const missing = await api()
            .get('/orders/65dcdec2b18ad5e4bd597f01/timeline')
            .set('Authorization', stranger.bearer);

        expect(other.status).toBe(404);
        expect(missing.status).toBe(404);
    });
});

describe('POST /orders — Idempotency-Key', () => {
    // A retried admin creation must replay the SAME order, not book a second one.
    it('replays the first order for a repeat of the same key and body, and books one', async () => {
        const { bearer, user } = await authenticateAs('admin');
        const product = await createProduct();
        const body = {
            userId: String(user._id),
            email: user.email,
            items: [{ productId: String(product._id), quantity: 1 }]
        };

        const first = await api()
            .post('/orders')
            .set('Authorization', bearer)
            .set('Idempotency-Key', 'order-key-1')
            .send(body);
        const second = await api()
            .post('/orders')
            .set('Authorization', bearer)
            .set('Idempotency-Key', 'order-key-1')
            .send(body);

        expect(first.status).toBe(201);
        expect(second.status).toBe(201);
        expect(second.headers['idempotent-replayed']).toBe('true');
        expect(second.body).toEqual(first.body);
        expect(await orderModel.countDocuments({})).toBe(1);
    });
});

describe('POST /orders — a walk-in order', () => {
    /** The contract's `CreateOrderRequest` requires only `email` and `items`; the answer carries no `userId`. */
    it('answers 201 against the spec when the body names no userId', async () => {
        const { bearer } = await authenticateAs('admin');
        const product = await createProduct();

        const response = await api()
            .post('/orders')
            .set('Authorization', bearer)
            .set('Idempotency-Key', 'walk-in-1')
            .send({
                email: 'counter@example.com',
                items: [{ productId: String(product._id), quantity: 1 }]
            });

        expect(response.status).toBe(201);
        expect(response.body.userId).toBeUndefined();
        expect(response.body.email).toBe('counter@example.com');
    });

    it('still answers 422 when the email is missing', async () => {
        const { bearer } = await authenticateAs('admin');
        const product = await createProduct();

        const response = await api()
            .post('/orders')
            .set('Authorization', bearer)
            .set('Idempotency-Key', 'walk-in-2')
            .send({ items: [{ productId: String(product._id), quantity: 1 }] });

        expect(response.status).toBe(422);
    });
});
