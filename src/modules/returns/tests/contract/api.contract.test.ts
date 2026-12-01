/**
 * @module
 * Contract tests for /returns over real HTTP — every response is judged against the spec
 * automatically (`@tests/contract`). Pins that each contract branch is reached: the 201 with its
 * `Location`, the withdrawal before dispatch that is a closed return, the staff decisions, and the
 * refusals a client acts on.
 */

import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs, authenticateAsRole, loginBearer, staleBearerFor } from '@tests/http';
import { createUser } from '@modules/users/tests/factories';
import type { UserDocument } from '@modules/users';
import { createProduct } from '@modules/products/tests/factories';
import { createOrder, forceOrderStatus, toOrderItem } from '@modules/orders/tests/factories';
import { carryOrderTo, fulfillmentOrdersOf } from '@modules/delivery/tests/factories';
import { deliveryService } from '@modules/delivery';
import { orderService } from '@modules/orders';
import { asAdmin, callerContextAs } from '@tests/callers';
import { OrderStatus } from '@types';
import { returnRepository } from '../../repository';

setupTestDb();

/** A customer logged in, with one order in `status`. */
const customerWithOrder = async (status: OrderStatus) => {
    const { user, bearer } = await authenticateAs('user');
    const product = await createProduct({ price: '20.00' });
    const carried = status === OrderStatus.shipped || status === OrderStatus.delivered;
    const order = await createOrder(user, [toOrderItem(product, 2)], {
        status: carried ? OrderStatus.processing : status
    });
    // Goods that left or arrived got there through the real doors, so the shipments exist.
    if (carried) await carryOrderTo(String(order._id), status);
    return { bearer, orderId: String(order._id), productId: String(product._id) };
};

describe('POST /returns', () => {
    it('opens a withdrawal on shipped goods: 201, Location, and a return born approved', async () => {
        const { bearer, orderId } = await customerWithOrder(OrderStatus.shipped);

        const response = await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({ orderId, reason: 'withdrawal' });

        expect(response.status).toBe(201);
        expect(response.headers.location).toBe(`/returns/${String(response.body.id)}`);
        expect(response.body).toMatchObject({
            status: 'approved',
            reason: 'withdrawal',
            orderId
        });
        expect(response.body.actions).toEqual({
            approve: false,
            decline: false,
            receive: false,
            recordProof: false,
            close: false,
            cancel: false
        });
    });

    it('cancels the order for a withdrawal before dispatch: 201, Location, and a return born closed', async () => {
        const { bearer, orderId } = await customerWithOrder(OrderStatus.paid);

        const response = await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({ orderId, reason: 'withdrawal' });

        expect(response.status).toBe(201);
        expect(response.headers.location).toBe(`/returns/${String(response.body.id)}`);
        expect(response.body).toMatchObject({
            status: 'closed',
            reason: 'withdrawal',
            orderId,
            lines: []
        });
        expect(response.body.actions).toEqual({
            approve: false,
            decline: false,
            receive: false,
            recordProof: false,
            close: false,
            cancel: false
        });

        const order = await api().get(`/orders/${orderId}`).set('Authorization', bearer);
        expect(order.body).toMatchObject({ status: 'canceled' });
        expect(order.body.actions.withdraw).toBe(false);
    });

    it('lists the withdrawal on the order afterwards, which is how the order page shows it', async () => {
        const { bearer, orderId } = await customerWithOrder(OrderStatus.processing);
        await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({ orderId, reason: 'withdrawal' });

        const list = await api().get('/returns').query({ orderId }).set('Authorization', bearer);

        expect(list.status).toBe(200);
        expect(list.body.items).toHaveLength(1);
        expect(list.body.items[0]).toMatchObject({ status: 'closed', reason: 'withdrawal' });
    });

    it('refuses more units than the order held with 422 RETURN_LINES_INVALID', async () => {
        const { bearer, orderId, productId } = await customerWithOrder(OrderStatus.delivered);

        const response = await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({ orderId, reason: 'defective', lines: [{ productId, quantity: 9 }] });

        expect(response.status).toBe(422);
        expect(response.body.errors[0].code).toBe('RETURN_LINES_INVALID');
    });

    it('refuses a reason that is not one of the four, with 422', async () => {
        const { bearer, orderId } = await customerWithOrder(OrderStatus.delivered);

        const response = await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({ orderId, reason: 'changed_my_mind' });

        expect(response.status).toBe(422);
    });

    it('refuses a canceled order with 409 RETURN_ORDER_NOT_RETURNABLE', async () => {
        const { bearer, orderId } = await customerWithOrder(OrderStatus.canceled);

        const response = await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({ orderId, reason: 'withdrawal' });

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('RETURN_ORDER_NOT_RETURNABLE');
    });

    it('answers 404 for an order that is not the caller’s', async () => {
        const { orderId } = await customerWithOrder(OrderStatus.shipped);
        const { bearer } = await authenticateAsRole('customer');

        const response = await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({ orderId, reason: 'withdrawal' });

        expect(response.status).toBe(404);
    });

    it('rejects a body with an unknown field with 422', async () => {
        const { bearer, orderId } = await customerWithOrder(OrderStatus.shipped);

        const response = await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({ orderId, reason: 'withdrawal', refundAmount: '1.00' });

        expect(response.status).toBe(422);
    });
});

describe('GET /returns and GET /returns/{id}', () => {
    it('lists the caller’s own returns, and serves one by id', async () => {
        const { bearer, orderId } = await customerWithOrder(OrderStatus.delivered);
        const created = await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({ orderId, reason: 'defective', note: 'Cracked' });

        const list = await api().get('/returns').query({ orderId }).set('Authorization', bearer);
        const one = await api()
            .get(`/returns/${String(created.body.id)}`)
            .set('Authorization', bearer);

        expect(list.status).toBe(200);
        expect(list.body.items).toHaveLength(1);
        expect(one.status).toBe(200);
        expect(one.body.note).toBe('Cracked');
    });

    it('leaves out the return of an order staff deleted', async () => {
        const { bearer, orderId } = await customerWithOrder(OrderStatus.delivered);
        const created = await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({ orderId, reason: 'defective' });
        expect(created.status).toBe(201);
        // Only a finished order can be hidden.
        await forceOrderStatus(orderId, OrderStatus.canceled);
        await orderService.removeById(orderId, false, callerContextAs('admin'));

        const list = await api().get('/returns').set('Authorization', bearer);

        expect(list.status).toBe(200);
        expect(list.body.items).toEqual([]);
    });

    it('lists a list item: the table’s fields, never the note, the decline message or the lines', async () => {
        const { bearer, orderId } = await customerWithOrder(OrderStatus.delivered);
        const admin = await authenticateAs('admin');
        await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({ orderId, reason: 'defective', note: 'Cracked' });

        // Staff list the same rows: the item is the same for them, with their own `actions`.
        const [mine, theirs] = await Promise.all(
            [bearer, admin.bearer].map((token) =>
                api().get('/returns').query({ orderId }).set('Authorization', token)
            )
        );

        for (const list of [mine, theirs]) {
            const [item] = list.body.items as Record<string, unknown>[];
            expect(item).toMatchObject({ orderId, reason: 'defective', status: 'requested' });
            expect(item).toHaveProperty('actions');
            for (const hidden of ['note', 'declineMessage', 'lines', 'returnPostage']) {
                expect(item).not.toHaveProperty(hidden);
            }
        }
    });

    it('keeps the returns with a proof of sending, or those without, by the boolean filter', async () => {
        const { warehouse, id } = await withdrawn();
        const { bearer: manager } = await authenticateAsRole('manager');
        await api()
            .post(`/returns/${id}/proof-of-sending`)
            .set('Authorization', warehouse)
            .send(PROOF);
        const idsOf = (filter: string) =>
            api()
                .get(`/returns?${filter}`)
                .set('Authorization', manager)
                .then((response) =>
                    (response.body.items as { id: string }[]).map((item) => item.id)
                );

        expect(await idsOf('proofOfSending=true')).toContain(id);
        expect(await idsOf('proofOfSending=false')).not.toContain(id);
        const sorted = await api()
            .get('/returns?sort=-proofOfSendingAt')
            .set('Authorization', manager);
        expect(sorted.status).toBe(200);
    });

    it('takes a comma-separated sort and refuses a field outside the enum', async () => {
        const { bearer } = await customerWithOrder(OrderStatus.delivered);

        const sorted = await api()
            .get('/returns?sort=-createdAt,status')
            .set('Authorization', bearer);
        const refused = await api().get('/returns?sort=note').set('Authorization', bearer);

        expect(sorted.status).toBe(200);
        expect(refused.status).toBe(422);
    });

    it('404s a return on someone else’s order', async () => {
        const { bearer, orderId } = await customerWithOrder(OrderStatus.delivered);
        const created = await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({ orderId, reason: 'defective' });
        const { bearer: strangerBearer } = await authenticateAsRole('customer');

        const response = await api()
            .get(`/returns/${String(created.body.id)}`)
            .set('Authorization', strangerBearer);

        expect(response.status).toBe(404);
    });
});

/** A staff account with a verified address, distinct per call, whose session a test can age. */
let staffAccounts = 0;

/** A staff user with the given role. */
const staffUser = (role: string) => {
    staffAccounts += 1;
    return createUser(
        { email: `${role}-${staffAccounts}@example.com`, verifiedAt: new Date() },
        role
    );
};

/** A `requested` return, and a manager to decide it. */
const requested = async () => {
    const { bearer, orderId } = await customerWithOrder(OrderStatus.delivered);
    const created = await api()
        .post('/returns')
        .set('Authorization', bearer)
        .send({ orderId, reason: 'defective' });
    const { bearer: manager } = await authenticateAsRole('manager');
    return { customer: bearer, manager, id: String(created.body.id) };
};

describe('POST /returns/{id}/approve and /decline', () => {
    it('approves with 200, and a second decision loses with 409', async () => {
        const { manager, id } = await requested();

        const first = await api().post(`/returns/${id}/approve`).set('Authorization', manager);
        const second = await api()
            .post(`/returns/${id}/decline`)
            .set('Authorization', manager)
            .send({ reason: 'return_period_ended' });

        expect(first.status).toBe(200);
        expect(first.body.status).toBe('approved');
        expect(second.status).toBe(409);
        expect(second.body.errors[0].code).toBe('RETURN_NOT_DECIDABLE');
    });

    it('declines with a reason: 200', async () => {
        const { manager, id } = await requested();

        const response = await api()
            .post(`/returns/${id}/decline`)
            .set('Authorization', manager)
            .send({ reason: 'no_defect_found', message: 'Worn' });

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({
            status: 'declined',
            declineReason: 'no_defect_found',
            declineMessage: 'Worn'
        });
    });

    it('requires a reason to decline: 422', async () => {
        const { manager, id } = await requested();

        const response = await api()
            .post(`/returns/${id}/decline`)
            .set('Authorization', manager)
            .send({});

        expect(response.status).toBe(422);
    });

    it('refuses free text where a code is due, and "other" without a message: 422', async () => {
        const { manager, id } = await requested();

        const freeText = await api()
            .post(`/returns/${id}/decline`)
            .set('Authorization', manager)
            .send({ reason: 'Too late' });
        const bareOther = await api()
            .post(`/returns/${id}/decline`)
            .set('Authorization', manager)
            .send({ reason: 'other' });

        expect(freeText.status).toBe(422);
        expect(bareOther.status).toBe(422);
        expect(bareOther.body.errors[0].details.field).toBe('message');
    });

    it('answers 404 for a return that does not exist', async () => {
        const { bearer } = await authenticateAsRole('manager');

        const response = await api()
            .post(`/returns/${'a'.repeat(24)}/approve`)
            .set('Authorization', bearer);

        expect(response.status).toBe(404);
    });
});

/** A withdrawal on a delivered order, and the warehouse account that receives it. */
const withdrawn = async () => {
    const { bearer, orderId } = await customerWithOrder(OrderStatus.delivered);
    const created = await api()
        .post('/returns')
        .set('Authorization', bearer)
        .send({ orderId, reason: 'withdrawal' });
    const { bearer: warehouse } = await authenticateAsRole('warehouse');
    return { customer: bearer, warehouse, id: String(created.body.id) };
};

/** The carrier's document, as the body carries it. */
const PROOF = { sentAt: '2026-03-02T09:00:00.000Z', carrier: 'Poste Italiane', reference: 'RR1IT' };

describe('POST /returns/{id}/proof-of-sending', () => {
    it('records the proof: 200, the return still approved and the action spent', async () => {
        const { warehouse, id } = await withdrawn();

        const response = await api()
            .post(`/returns/${id}/proof-of-sending`)
            .set('Authorization', warehouse)
            .send(PROOF);

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({
            status: 'approved',
            proofOfSendingAt: PROOF.sentAt,
            proofCarrier: PROOF.carrier,
            proofReference: PROOF.reference
        });
        expect(response.body.actions).toMatchObject({ receive: true, recordProof: false });
    });

    it('answers 409 RETURN_PROOF_ALREADY_RECORDED to a second call', async () => {
        const { warehouse, id } = await withdrawn();
        await api()
            .post(`/returns/${id}/proof-of-sending`)
            .set('Authorization', warehouse)
            .send(PROOF);

        const response = await api()
            .post(`/returns/${id}/proof-of-sending`)
            .set('Authorization', warehouse)
            .send(PROOF);

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('RETURN_PROOF_ALREADY_RECORDED');
    });

    it('refuses a body missing the carrier with 422', async () => {
        const { warehouse, id } = await withdrawn();

        const response = await api()
            .post(`/returns/${id}/proof-of-sending`)
            .set('Authorization', warehouse)
            .send({ sentAt: PROOF.sentAt, reference: PROOF.reference });

        expect(response.status).toBe(422);
    });

    it('opens the refund of a faulty item when staff send refundOnProof, and says so on the return', async () => {
        const { bearer, orderId } = await customerWithOrder(OrderStatus.delivered);
        const created = await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({ orderId, reason: 'defective', note: 'Cracked' });
        const id = String(created.body.id);
        const { bearer: manager } = await authenticateAsRole('manager');
        await api().post(`/returns/${id}/approve`).set('Authorization', manager);
        const { bearer: warehouse } = await authenticateAsRole('warehouse');

        const response = await api()
            .post(`/returns/${id}/proof-of-sending`)
            .set('Authorization', warehouse)
            .send({ ...PROOF, refundOnProof: true });

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({ status: 'approved', refundOnProof: true });
        expect(response.body.actions).toMatchObject({ cancel: false });
    });

    it('answers 422 RETURN_REFUND_ON_PROOF_INVALID to refundOnProof on a withdrawal', async () => {
        const { warehouse, id } = await withdrawn();

        const response = await api()
            .post(`/returns/${id}/proof-of-sending`)
            .set('Authorization', warehouse)
            .send({ ...PROOF, refundOnProof: true });

        expect(response.status).toBe(422);
        expect(response.body.errors[0].code).toBe('RETURN_REFUND_ON_PROOF_INVALID');
    });

    it('refuses the buyer: only whoever receives returns records a proof', async () => {
        const { customer, id } = await withdrawn();

        const response = await api()
            .post(`/returns/${id}/proof-of-sending`)
            .set('Authorization', customer)
            .send(PROOF);

        expect(response.status).toBe(403);
    });

    describe('with a session past the critical window', () => {
        afterEach(() => jest.useRealTimers());

        it('answers 401 REAUTH_REQUIRED and records nothing', async () => {
            const { id } = await withdrawn();
            const stale = await staleBearerFor(await staffUser('warehouse'), 'critical');

            const response = await api()
                .post(`/returns/${id}/proof-of-sending`)
                .set('Authorization', stale)
                .send(PROOF);

            expect(response.status).toBe(401);
            expect(response.body.errors[0].code).toBe('REAUTH_REQUIRED');
            const stored = await returnRepository.findById(id);
            expect(stored?.proofOfSendingAt).toBeUndefined();
        });
    });
});

describe('POST /returns/{id}/receive', () => {
    it('records the goods arriving: 200, and a return with no refund to wait for stays received', async () => {
        const { warehouse, id } = await withdrawn();

        const response = await api()
            .post(`/returns/${id}/receive`)
            .set('Authorization', warehouse)
            .send({});

        expect(response.status).toBe(200);
        // No payment stands behind a hand-built fixture order, so no refund opens: the goods are
        // in, and staff close the return by hand once they have checked the money.
        expect(response.body.status).toBe('received');
        expect(response.body.receivedAt).toEqual(expect.any(String));
    });

    // `receive:Return` carries `stepUp: critical` on the key: receiving pays the customer back.
    describe('with a session past the critical window', () => {
        afterEach(() => jest.useRealTimers());

        it('answers 401 REAUTH_REQUIRED and leaves the return awaiting its goods', async () => {
            const { id } = await withdrawn();
            const stale = await staleBearerFor(await staffUser('warehouse'), 'critical');

            const response = await api().post(`/returns/${id}/receive`).set('Authorization', stale);

            expect(response.status).toBe(401);
            expect(response.body.errors[0].code).toBe('REAUTH_REQUIRED');
            const stored = await returnRepository.findById(id);
            expect(stored?.status).toBe('approved');
            expect(stored?.receivedAt).toBeUndefined();
        });
    });

    it('refuses paidOutside to a caller who may receive but not refund: 403, the return still awaiting its goods', async () => {
        const { warehouse, id } = await withdrawn();

        const response = await api()
            .post(`/returns/${id}/receive`)
            .set('Authorization', warehouse)
            .send({ paidOutside: { method: 'cash' } });

        expect(response.status).toBe(403);
        const stored = await returnRepository.findById(id);
        expect(stored?.status).toBe('approved');
    });

    it('takes paidOutside from a caller who may refund, and answers the return as for any receipt', async () => {
        const { id } = await withdrawn();
        const { bearer: adminBearer } = await authenticateAsRole('admin');

        const response = await api()
            .post(`/returns/${id}/receive`)
            .set('Authorization', adminBearer)
            .send({ paidOutside: { method: 'bank_transfer', reference: 'CRO 1' } });

        expect(response.status).toBe(200);
        expect(response.body.receivedAt).toEqual(expect.any(String));
    });

    it('refuses paidOutside with a method the contract does not name: 422', async () => {
        const { warehouse, id } = await withdrawn();

        const response = await api()
            .post(`/returns/${id}/receive`)
            .set('Authorization', warehouse)
            .send({ paidOutside: { method: 'card' } });

        expect(response.status).toBe(422);
    });

    it('takes no body at all', async () => {
        const { warehouse, id } = await withdrawn();

        const response = await api().post(`/returns/${id}/receive`).set('Authorization', warehouse);

        expect(response.status).toBe(200);
    });

    it('answers 409 RETURN_NOT_RECEIVABLE for a second receipt', async () => {
        const { warehouse, id } = await withdrawn();
        await api().post(`/returns/${id}/receive`).set('Authorization', warehouse);

        const response = await api().post(`/returns/${id}/receive`).set('Authorization', warehouse);

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('RETURN_NOT_RECEIVABLE');
    });

    it('refuses a deduction the refund cannot bear with 422 RETURN_DEDUCTION_INVALID', async () => {
        const { warehouse, id } = await withdrawn();

        const response = await api()
            .post(`/returns/${id}/receive`)
            .set('Authorization', warehouse)
            .send({ handlingDeduction: '1000000.00' });

        expect(response.status).toBe(422);
        expect(response.body.errors[0]).toMatchObject({
            code: 'RETURN_DEDUCTION_INVALID',
            details: { field: 'handlingDeduction' }
        });
    });

    it('refuses a restock count for a product the return does not hold with 422 RETURN_RESTOCK_INVALID', async () => {
        const { warehouse, id } = await withdrawn();

        const response = await api()
            .post(`/returns/${id}/receive`)
            .set('Authorization', warehouse)
            .send({ lines: [{ productId: 'a'.repeat(24), restock: 1 }] });

        expect(response.status).toBe(422);
        expect(response.body.errors[0]).toMatchObject({
            code: 'RETURN_RESTOCK_INVALID',
            details: { field: 'lines.0.restock' }
        });
        const stored = await returnRepository.findById(id);
        expect(stored?.status).toBe('approved');
    });

    it('takes a restock count of 0 and records it on the line', async () => {
        const { warehouse, id } = await withdrawn();
        const read = await returnRepository.findById(id);
        const productId = String(read?.lines[0]?.productId);

        const response = await api()
            .post(`/returns/${id}/receive`)
            .set('Authorization', warehouse)
            .send({ lines: [{ productId, restock: 0 }] });

        expect(response.status).toBe(200);
        expect(response.body.lines[0]).toMatchObject({ productId, restocked: 0 });
    });

    it('answers 404 for a return that does not exist', async () => {
        const { bearer } = await authenticateAsRole('warehouse');

        const response = await api()
            .post(`/returns/${'a'.repeat(24)}/receive`)
            .set('Authorization', bearer);

        expect(response.status).toBe(404);
    });
});

/** A withdrawal that was received but whose refund will not follow: stored as `received`. */
const receivedAndStuck = async () => {
    const { warehouse, id } = await withdrawn();
    await returnRepository.claimStatus(id, ['approved'], 'received', { receivedAt: new Date() });
    return { warehouse, id };
};

describe('POST /returns/{id}/close', () => {
    it('closes a received return by hand: 200, closed, and no further close offered', async () => {
        const { warehouse, id } = await receivedAndStuck();

        const response = await api()
            .post(`/returns/${id}/close`)
            .set('Authorization', warehouse)
            .send({ note: 'the buyer was paid back in cash' });

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({ id, status: 'closed' });
        expect(response.body.closedAt).toEqual(expect.any(String));
        expect(response.body.actions.close).toBe(false);
    });

    it('takes no body at all', async () => {
        const { warehouse, id } = await receivedAndStuck();

        const response = await api().post(`/returns/${id}/close`).set('Authorization', warehouse);

        expect(response.status).toBe(200);
    });

    it('answers 409 RETURN_NOT_CLOSABLE for a return that is not received', async () => {
        const { warehouse, id } = await withdrawn();

        const response = await api().post(`/returns/${id}/close`).set('Authorization', warehouse);

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('RETURN_NOT_CLOSABLE');
    });

    it('refuses a note over 1000 characters with 422', async () => {
        const { warehouse, id } = await receivedAndStuck();

        const response = await api()
            .post(`/returns/${id}/close`)
            .set('Authorization', warehouse)
            .send({ note: 'x'.repeat(1001) });

        expect(response.status).toBe(422);
    });

    it('answers 404 for a return that does not exist', async () => {
        const { bearer } = await authenticateAsRole('warehouse');

        const response = await api()
            .post(`/returns/${'a'.repeat(24)}/close`)
            .set('Authorization', bearer);

        expect(response.status).toBe(404);
    });

    // `receive:Return` carries `stepUp: critical` on the key, and the close rides the same key.
    describe('with a session past the critical window', () => {
        afterEach(() => jest.useRealTimers());

        it('answers 401 REAUTH_REQUIRED and leaves the return received', async () => {
            const { id } = await receivedAndStuck();
            const stale = await staleBearerFor(await staffUser('warehouse'), 'critical');

            const response = await api().post(`/returns/${id}/close`).set('Authorization', stale);

            expect(response.status).toBe(401);
            expect(response.body.errors[0].code).toBe('REAUTH_REQUIRED');
            const stored = await returnRepository.findById(id);
            expect(stored?.status).toBe('received');
        });
    });
});

describe('POST /returns/{id}/cancel', () => {
    it('cancels an approved return: 200, canceled, and no further cancel offered', async () => {
        const { id } = await withdrawn();
        const { bearer } = await authenticateAsRole('support');

        const response = await api()
            .post(`/returns/${id}/cancel`)
            .set('Authorization', bearer)
            .send({ note: 'the buyer never sent it' });

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({ id, status: 'canceled' });
        expect(response.body.canceledAt).toEqual(expect.any(String));
        expect(response.body.actions.cancel).toBe(false);
    });

    it('takes no body at all', async () => {
        const { id } = await withdrawn();
        const { bearer } = await authenticateAsRole('support');

        const response = await api().post(`/returns/${id}/cancel`).set('Authorization', bearer);

        expect(response.status).toBe(200);
    });

    it('answers 409 RETURN_NOT_CANCELABLE to a second cancel', async () => {
        const { id } = await withdrawn();
        const { bearer } = await authenticateAsRole('support');
        await api().post(`/returns/${id}/cancel`).set('Authorization', bearer);

        const response = await api().post(`/returns/${id}/cancel`).set('Authorization', bearer);

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('RETURN_NOT_CANCELABLE');
    });

    it('refuses a note over 500 characters with 422', async () => {
        const { id } = await withdrawn();
        const { bearer } = await authenticateAsRole('support');

        const response = await api()
            .post(`/returns/${id}/cancel`)
            .set('Authorization', bearer)
            .send({ note: 'x'.repeat(501) });

        expect(response.status).toBe(422);
    });

    it('refuses the buyer, and a warehouse member without update:Return, with 403', async () => {
        const { customer, warehouse, id } = await withdrawn();

        const asBuyer = await api().post(`/returns/${id}/cancel`).set('Authorization', customer);
        const asWarehouse = await api()
            .post(`/returns/${id}/cancel`)
            .set('Authorization', warehouse);

        expect(asBuyer.status).toBe(403);
        expect(asWarehouse.status).toBe(403);
    });

    it('answers 404 for a return that does not exist', async () => {
        const { bearer } = await authenticateAsRole('support');

        const response = await api()
            .post(`/returns/${'a'.repeat(24)}/cancel`)
            .set('Authorization', bearer);

        expect(response.status).toBe(404);
    });

    it('needs no fresh session: nothing moves', async () => {
        const { id } = await withdrawn();
        const stale = await staleBearerFor(await staffUser('support'), 'critical');

        const response = await api().post(`/returns/${id}/cancel`).set('Authorization', stale);

        expect(response.status).toBe(200);
    });
});

/**
 * A customer logged in, with a `processing` order of two products of which only the first has
 * shipped — so the second is a remainder waiting to be canceled.
 */
const customerWithPartlyShippedOrder = async () => {
    const { user, bearer } = await authenticateAs('user');
    return { bearer, ...(await partlyShippedFor(user)) };
};

/** The same order for an account that already exists — a staff member shopping as a customer. */
const partlyShippedFor = async (user: UserDocument) => {
    const shipped = await createProduct({ price: '20.00' });
    const waiting = await createProduct({ price: '5.00' });
    const order = await createOrder(user, [toOrderItem(shipped, 1), toOrderItem(waiting, 2)], {
        status: OrderStatus.processing
    });
    const [fulfillmentOrder] = await fulfillmentOrdersOf(String(order._id));
    await deliveryService.shipFulfillmentOrder(
        String(fulfillmentOrder._id),
        { lines: [{ productId: String(shipped._id), quantity: 1 }] },
        asAdmin(),
        callerContextAs('admin')
    );
    return {
        orderId: String(order._id),
        fulfillmentOrderId: String(fulfillmentOrder._id),
        waitingId: String(waiting._id)
    };
};

describe('GET /returns/options', () => {
    it('matches the contract: what can be returned, and what a cancel would refund', async () => {
        const { bearer, orderId, fulfillmentOrderId, waitingId } =
            await customerWithPartlyShippedOrder();

        const response = await api()
            .get('/returns/options')
            .query({ orderId })
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({
            orderId,
            currency: 'EUR',
            returnable: [{ quantity: 1 }],
            cancelable: [
                {
                    fulfillmentOrderId,
                    number: 1,
                    lines: [{ productId: waitingId, quantity: 2 }],
                    refundAmount: '10.00',
                    shippingRefund: '0.00'
                }
            ]
        });
    });

    it('answers 404 for an order that is not the caller’s, and 422 without an orderId', async () => {
        const { orderId } = await customerWithPartlyShippedOrder();
        const { bearer } = await authenticateAsRole('customer');

        const stranger = await api()
            .get('/returns/options')
            .query({ orderId })
            .set('Authorization', bearer);
        const missing = await api().get('/returns/options').set('Authorization', bearer);

        expect(stranger.status).toBe(404);
        expect(missing.status).toBe(422);
    });
});

describe('POST /returns — kind: cancellation', () => {
    it('matches the contract: 201, Location, and a return born closed with the remainder as its lines', async () => {
        const { bearer, orderId, fulfillmentOrderId, waitingId } =
            await customerWithPartlyShippedOrder();

        const response = await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({ orderId, reason: 'withdrawal', kind: 'cancellation', fulfillmentOrderId });

        expect(response.status).toBe(201);
        expect(response.headers.location).toBe(`/returns/${String(response.body.id)}`);
        expect(response.body).toMatchObject({
            kind: 'cancellation',
            status: 'closed',
            fulfillmentOrderId,
            lines: [{ productId: waitingId, quantity: 2 }],
            refundAmount: '10.00'
        });
        // The order moved on with it: nothing remains, one shipment is still out.
        const order = await api().get(`/orders/${orderId}`).set('Authorization', bearer);
        expect(order.body).toMatchObject({ status: 'shipped', fulfillmentStatus: 'shipped' });
    });

    it('refuses a cancellation that names no fulfillment order with 422 RETURN_CANCELLATION_INVALID', async () => {
        const { bearer, orderId } = await customerWithPartlyShippedOrder();

        const response = await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({ orderId, reason: 'withdrawal', kind: 'cancellation' });

        expect(response.status).toBe(422);
        expect(response.body.errors[0].code).toBe('RETURN_CANCELLATION_INVALID');
    });

    it('refuses a second cancel of the same remainder with 409 RETURN_NOTHING_TO_CANCEL', async () => {
        const { bearer, orderId, fulfillmentOrderId } = await customerWithPartlyShippedOrder();
        const cancel = () =>
            api()
                .post('/returns')
                .set('Authorization', bearer)
                .send({ orderId, reason: 'withdrawal', kind: 'cancellation', fulfillmentOrderId });
        await cancel();

        const again = await cancel();

        expect(again.status).toBe(409);
        expect(again.body.errors[0].code).toBe('RETURN_NOTHING_TO_CANCEL');
    });

    it('lets staff holding the refund key cancel a customer’s remainder, and refuses the warehouse', async () => {
        const { orderId, fulfillmentOrderId } = await customerWithPartlyShippedOrder();
        const { bearer: warehouse } = await authenticateAsRole('warehouse');
        const { bearer: moderator } = await authenticateAsRole('moderator');
        const body = { orderId, reason: 'other', kind: 'cancellation', fulfillmentOrderId };

        const refused = await api().post('/returns').set('Authorization', warehouse).send(body);
        const allowed = await api().post('/returns').set('Authorization', moderator).send(body);

        expect(refused.status).toBe(403);
        expect(allowed.status).toBe(201);
        expect(allowed.body).toMatchObject({ kind: 'cancellation', reason: 'other' });
    });
});

/** A moderator account (holds the refund key), and what the order it may cancel looks like. */
const staleModerator = async () => {
    const moderator = await staffUser('moderator');
    return { moderator, bearer: await staleBearerFor(moderator, 'critical') };
};

/** Whether the remainder is still waiting: nothing canceled, nothing refunded. */
const stillWaiting = (orderId: string) =>
    fulfillmentOrdersOf(orderId).then(([first]) => first.status === 'in_progress');

describe('POST /returns — a staff cancellation asks a fresh session, the buyer’s withdrawal never does', () => {
    afterEach(() => jest.useRealTimers());

    it('answers a stale staff cancellation 401 REAUTH_REQUIRED, and cancels nothing', async () => {
        const { orderId, fulfillmentOrderId } = await customerWithPartlyShippedOrder();
        const { bearer } = await staleModerator();

        const response = await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({ orderId, reason: 'other', kind: 'cancellation', fulfillmentOrderId });

        expect(response.status).toBe(401);
        expect(response.body.errors[0].code).toBe('REAUTH_REQUIRED');
        expect(await stillWaiting(orderId)).toBe(true);
    });

    /**
     * The ledger records any JSON answer: the 401 must be refused before it, or the same key would
     * replay it after the staff member has re-authenticated.
     */
    it('lets the same Idempotency-Key through once the staff member has re-authenticated', async () => {
        const { orderId, fulfillmentOrderId } = await customerWithPartlyShippedOrder();
        const { moderator, bearer: stale } = await staleModerator();
        const send = (bearer: string) =>
            api()
                .post('/returns')
                .set('Authorization', bearer)
                .set('Idempotency-Key', 'staff-cancel-key-1')
                .send({ orderId, reason: 'other', kind: 'cancellation', fulfillmentOrderId });

        const challenged = await send(stale);
        const retried = await send(await loginBearer(moderator.email));

        expect(challenged.status).toBe(401);
        expect(retried.status).toBe(201);
        expect(retried.headers['idempotent-replayed']).toBeUndefined();
    });

    it('refuses staff naming withdrawal without the stated date and channel with 422, never 201', async () => {
        const { orderId, fulfillmentOrderId } = await customerWithPartlyShippedOrder();
        const { bearer } = await staleModerator();

        const response = await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({ orderId, reason: 'withdrawal', kind: 'cancellation', fulfillmentOrderId });

        // No step-up without `statedVia`, and nothing is written: the request is simply refused.
        expect(response.status).toBe(422);
        expect(response.body.errors[0].code).toBe('RETURN_STATEMENT_INVALID');
        expect(await stillWaiting(orderId)).toBe(true);
    });

    it('asks a fresh session whenever the body carries statedVia, and writes nothing without it', async () => {
        const { orderId, fulfillmentOrderId } = await customerWithPartlyShippedOrder();
        const { bearer } = await staleModerator();

        const response = await api().post('/returns').set('Authorization', bearer).send({
            orderId,
            reason: 'withdrawal',
            kind: 'cancellation',
            fulfillmentOrderId,
            requestedAt: new Date().toISOString(),
            statedVia: 'phone'
        });

        expect(response.status).toBe(401);
        expect(response.body.errors[0].code).toBe('REAUTH_REQUIRED');
        expect(await stillWaiting(orderId)).toBe(true);
    });

    it('never prompts a staff member withdrawing from their own order', async () => {
        const moderator = await staffUser('moderator');
        const bearer = await staleBearerFor(moderator, 'critical');
        const { orderId, fulfillmentOrderId } = await partlyShippedFor(moderator);

        const response = await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({ orderId, reason: 'withdrawal', kind: 'cancellation', fulfillmentOrderId });

        expect(response.status).toBe(201);
        expect(response.body).toMatchObject({ reason: 'withdrawal', kind: 'cancellation' });
    });

    it.each([
        ['an array reason', { reason: ['withdrawal'] }],
        ['no reason', {}],
        ['a reason in the wrong case', { reason: 'WITHDRAWAL' }],
        ['a kind in the wrong case', { reason: 'other', kind: 'Cancellation' }]
    ])('never lets %s from a stale staff session cancel anything', async (_name, overrides) => {
        const { orderId, fulfillmentOrderId } = await customerWithPartlyShippedOrder();
        const { bearer } = await staleModerator();

        const response = await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({ orderId, kind: 'cancellation', fulfillmentOrderId, ...overrides });

        expect(response.status).not.toBe(201);
        expect(await stillWaiting(orderId)).toBe(true);
    });
});

/** The same id, typed in capitals; a letterless one would pass untouched and prove nothing. */
const capitals = (id: string) => {
    expect(id.toUpperCase()).not.toBe(id);
    return id.toUpperCase();
};

describe('an id typed in capitals', () => {
    it('opens a withdrawal over the lines it names, as the stored product id does', async () => {
        const { bearer, orderId, productId } = await customerWithOrder(OrderStatus.delivered);

        const response = await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({
                orderId: capitals(orderId),
                reason: 'defective',
                lines: [{ productId: capitals(productId), quantity: 1 }]
            });

        expect(response.status).toBe(201);
        expect(response.body).toMatchObject({ orderId, lines: [{ productId, quantity: 1 }] });
    });

    it('records a receipt over the lines it names', async () => {
        const { warehouse, id } = await withdrawn();
        const read = await returnRepository.findById(id);
        const productId = String(read?.lines[0]?.productId);

        const response = await api()
            .post(`/returns/${id}/receive`)
            .set('Authorization', warehouse)
            .send({ lines: [{ productId: capitals(productId), restock: 0 }] });

        expect(response.status).toBe(200);
        expect(response.body.lines[0]).toMatchObject({ productId, restocked: 0 });
    });

    it('answers the options of an order under its stored id', async () => {
        const { bearer, orderId } = await customerWithPartlyShippedOrder();

        const response = await api()
            .get('/returns/options')
            .query({ orderId: capitals(orderId) })
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.orderId).toBe(orderId);
    });

    it('cancels the remainder of the fulfillment order it names', async () => {
        const { bearer, orderId, fulfillmentOrderId } = await customerWithPartlyShippedOrder();

        const response = await api()
            .post('/returns')
            .set('Authorization', bearer)
            .send({
                orderId,
                reason: 'withdrawal',
                kind: 'cancellation',
                fulfillmentOrderId: capitals(fulfillmentOrderId)
            });

        expect(response.status).toBe(201);
        expect(response.body).toMatchObject({ kind: 'cancellation', fulfillmentOrderId });
    });
});
