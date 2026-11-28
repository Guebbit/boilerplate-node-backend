/**
 * @module
 * Contract tests for /payments. Every route requires authentication, and all but the reference
 * lookup answer the same `PaymentEnvelope` — that one answers an `Order`, being the step before a
 * payment exists. What these pin is that each contract branch — the 201 intent, the 200 confirm,
 * the three distinguishable 409s, the 404s — is actually reached over HTTP. The money rules live
 * in the unit suite.
 */

import { randomUUID } from 'node:crypto';
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs, authenticateAsRole, staleBearerFor } from '@tests/http';
import { createUser, createAdminUser } from '@modules/users/tests/factories';
import { createProduct } from '@modules/products/tests/factories';
import { createOrder, toOrderItem } from '@modules/orders/tests/factories';
import { signWebhookPayload, WEBHOOK_SIGNATURE_HEADER } from '@modules/payments/providers';
import { paymentRepository } from '@modules/payments/repository';
import { inventoryService } from '@modules/inventory';
import {
    addFakeExternalRefund,
    fakePaymentProvider,
    setFakeOutcome,
    setFakeRefundFailure
} from '@scenarios/support/doubles/payments/fake';
import { registerPaymentProvider } from '@modules/payments/providers/registry';
import { onDomainEvent } from '@kernel/events';
import { settleOutboxNudges } from '@kernel/outbox';
import { ORDER_STATUS_CHANGED } from '@modules/orders';
import { MISSING_ID } from '@tests/ids';
import { setEnvironment } from '@tests/environment';
import { transferOrder as openTransferOrder } from '../factories';

setupTestDb();

/**
 * Literals, not imported from the fake PSP's file — a contract test's inputs come from what the
 * provider's own documentation publishes (`pm_card_visa` succeeds, `pm_card_declined` is refused),
 * not from the code the contract describes. Importing the double would make a rename of either
 * value pass silently while this test quietly stopped meaning anything.
 */
const GOOD_METHOD = 'pm_card_visa';

/** The provider test payment method that always declines. */
const DECLINE_METHOD = 'pm_card_declined';

/** Logs a customer in with one pending order, returning both. */
const authenticateWithOrder = async () => {
    const { user, bearer } = await authenticateAs('user');
    const product = await createProduct({ price: '10.00' });
    const order = await createOrder(user, [toOrderItem(product, 2)]);
    return { bearer, order };
};

/** The full intent, for the confirm cases. */
const authenticateWithIntent = async () => {
    const { bearer, order } = await authenticateWithOrder();
    const response = await api()
        .post('/payments')
        .set('Authorization', bearer)
        .send({ orderId: String(order._id) });

    if (response.status !== 201)
        throw new Error(
            `payments setup failed: POST /payments returned ${response.status} — ${JSON.stringify(response.body)}`
        );

    return { bearer, order, paymentId: String(response.body.id) };
};

/**
 * A pending `bank_transfer` order with its transfer payment opened, and the customer who placed
 * it — the payment carries the RF reference, as `order.created`'s listener leaves it.
 */
const transferOrderOf = async () => {
    const { user, bearer } = await authenticateAs('user');
    const { order, reference } = await openTransferOrder({ user });
    return { order, reference, customerBearer: bearer };
};

/** A customer who paid in full, over HTTP — the fixture the refund tests start from. */
const paidOrder = async () => {
    const { bearer, order, paymentId } = await authenticateWithIntent();
    const confirmed = await api()
        .post(`/payments/${paymentId}/confirm`)
        .set('Authorization', bearer)
        .send({ paymentMethodRef: GOOD_METHOD });

    if (confirmed.status !== 200 || confirmed.body?.status !== 'succeeded')
        throw new Error(
            `payments setup failed: POST /payments/${paymentId}/confirm returned ${confirmed.status} — ${JSON.stringify(confirmed.body)}`
        );

    return { bearer, order, paymentId };
};

// Literals, as the rest of this file: a delivery's inputs come from the contract, not the double.
/** A dispute delivery for an intent, as the contract spells it. */
const disputeEvent = (providerRef: string, over: Record<string, unknown> = {}) => ({
    id: 'evt_dp',
    providerRef,
    dispute: {
        disputeRef: 'dp_contract',
        kind: 'chargeback',
        status: 'needs_response',
        reason: 'product_not_received',
        amount: '20.00',
        currency: 'EUR',
        fundsWithdrawn: true,
        evidenceDueBy: '2026-10-20T10:00:00.000Z',
        observedAt: '2026-10-10T10:00:00.000Z',
        dashboardUrl: 'https://dashboard.example/disputes/dp_contract',
        ...over
    }
});

describe('GET /payments/methods', () => {
    it('matches the contract, unauthenticated included — methods are pre-purchase information', async () => {
        const response = await api().get('/payments/methods');

        expect(response.status).toBe(200);
        expect(response.body.methods.length).toBeGreaterThan(0);
        expect(response.body.methods.map((method: { id: string }) => method.id)).toContain('card');
    });
});

/**
 * A deployment with no card payment provider: `NODE_PAYMENT_PROVIDER` unset. Nothing can take a
 * card, so nothing about cards exists: no method, no intent, no webhook route.
 */
describe('with no card payment provider configured', () => {
    beforeEach(() => {
        setEnvironment({ NODE_PAYMENT_PROVIDER: undefined });
    });

    it('GET /payments/methods does not list card', async () => {
        const response = await api().get('/payments/methods');

        expect(response.status).toBe(200);
        expect(response.body.methods.map((method: { id: string }) => method.id)).not.toContain(
            'card'
        );
    });

    it('POST /payments answers 409 PAYMENT_CARD_NOT_AVAILABLE and opens nothing', async () => {
        const { bearer, order } = await authenticateWithOrder();

        const response = await api()
            .post('/payments')
            .set('Authorization', bearer)
            .send({ orderId: String(order._id) });

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('PAYMENT_CARD_NOT_AVAILABLE');
        expect(await paymentRepository.findByOrderId(String(order._id))).toBeNull();
    });

    it('POST /payments/webhook/{provider} still reaches an installed adapter: the path decides, not the env', async () => {
        const body = JSON.stringify({ id: 'evt_no_env', providerRef: 'x' });

        const response = await api()
            .post('/payments/webhook/fake')
            .set('Content-Type', 'application/json')
            .set(WEBHOOK_SIGNATURE_HEADER, signWebhookPayload(body))
            .send(body);

        expect(response.status).toBe(204);
    });
});

describe('POST /payments', () => {
    it('matches the contract for a fresh intent', async () => {
        const { bearer, order } = await authenticateWithOrder();

        const response = await api()
            .post('/payments')
            .set('Authorization', bearer)
            .send({ orderId: String(order._id) });

        expect(response.status).toBe(201);
        expect(response.body.amount).toBe('20.00');
        expect(response.body.status).toBe('requires_confirmation');
        // The answer is what the payment form keeps: it must say the next step is `pay`.
        expect(response.body.actions).toEqual({
            pay: true,
            sync: false,
            refund: false,
            settleRefundByHand: [],
            cancelRefund: [],
            syncRefunds: false,
            recordLateTransfer: false
        });
    });

    /**
     * A 201 says a payment was created (RFC 9110 §15.3.2). Asking again refreshes the one
     * row an order can have, so it answers 200 — the same payment, no second Location.
     */
    it('answers 200 for the same intent when asked again, and 201 with a Location only the first time', async () => {
        const { bearer, order } = await authenticateWithOrder();
        const ask = () =>
            api()
                .post('/payments')
                .set('Authorization', bearer)
                .send({ orderId: String(order._id) });

        const first = await ask();
        const again = await ask();

        expect(first.status).toBe(201);
        expect(first.headers.location).toBe(`/payments/${String(first.body.id)}`);
        expect(again.status).toBe(200);
        expect(again.headers.location).toBeUndefined();
        expect(again.body.id).toBe(first.body.id);
    });

    it('never publishes the provider reference, and returns the client secret only here', async () => {
        /**
         * Two opposite rules on one response. `providerRef` operates on real money at the provider
         * and no client has an operation that needs it. `clientSecret` authorises COMPLETING this
         * payment, so it must reach the browser exactly once and be stored nowhere.
         */
        const { bearer, order } = await authenticateWithOrder();

        const intent = await api()
            .post('/payments')
            .set('Authorization', bearer)
            .send({ orderId: String(order._id) });
        const readBack = await api()
            .get(`/orders/${String(order._id)}/payments`)
            .set('Authorization', bearer);

        expect(intent.body).not.toHaveProperty('providerRef');
        expect(intent.body.clientSecret).toEqual(expect.any(String));
        expect(readBack.body.items[0]).not.toHaveProperty('providerRef');
        expect(readBack.body.items[0]).not.toHaveProperty('clientSecret');
    });

    it('matches the error contract for an order that does not exist', async () => {
        const { bearer } = await authenticateAs('user');

        const response = await api()
            .post('/payments')
            .set('Authorization', bearer)
            .send({ orderId: MISSING_ID });

        expect(response.status).toBe(404);
    });

    it('matches the error contract for an invalid body', async () => {
        const { bearer } = await authenticateAs('user');

        const response = await api().post('/payments').set('Authorization', bearer).send({});

        expect(response.status).toBe(422);
    });
});

describe('POST /payments/{id}/confirm', () => {
    it('matches the contract for a successful charge', async () => {
        const { bearer, paymentId } = await authenticateWithIntent();

        const response = await api()
            .post(`/payments/${paymentId}/confirm`)
            .set('Authorization', bearer)
            .send({ paymentMethodRef: GOOD_METHOD });

        expect(response.status).toBe(200);
        expect(response.body.status).toBe('succeeded');
        expect(response.body.actions).toEqual({
            pay: false,
            sync: false,
            refund: false,
            settleRefundByHand: [],
            cancelRefund: [],
            syncRefunds: false,
            recordLateTransfer: false
        });
    });

    it('matches the error contract for a declined card', async () => {
        const { bearer, paymentId } = await authenticateWithIntent();

        const response = await api()
            .post(`/payments/${paymentId}/confirm`)
            .set('Authorization', bearer)
            .send({ paymentMethodRef: DECLINE_METHOD });

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('PAYMENT_DECLINED');
    });

    it('matches the error contract for a payment that does not exist', async () => {
        const { bearer } = await authenticateAs('user');

        const response = await api()
            .post(`/payments/${MISSING_ID}/confirm`)
            .set('Authorization', bearer)
            .send({ paymentMethodRef: GOOD_METHOD });

        expect(response.status).toBe(404);
    });

    it.each([
        '4242 4242 4242 4242',
        '4242424242424242',
        '4242-4242-4242-4242',
        '4242_4242_4242_4242'
    ])(
        'matches the error contract for a card number as the method reference (%s)',
        async (paymentMethodRef) => {
            const { bearer, paymentId } = await authenticateWithIntent();

            const response = await api()
                .post(`/payments/${paymentId}/confirm`)
                .set('Authorization', bearer)
                /**
                 * The contract wants a provider handle, which always holds a letter: every
                 * spelling of a card number (spaces, digits only, dashes, underscores) is a 422.
                 */
                .send({ paymentMethodRef });

            expect(response.status).toBe(422);
        }
    );

    it.each([
        ['too short', 'ab'],
        ['too long', 'a'.repeat(256)]
    ])('matches the error contract for a %s method reference', async (_label, paymentMethodRef) => {
        /**
         * The contract states minLength: 3 and maxLength: 255 — only the `pattern` half (spaces,
         * above) was ever exercised, so a length regression on either bound had nothing to fail it.
         */
        const { bearer, paymentId } = await authenticateWithIntent();

        const response = await api()
            .post(`/payments/${paymentId}/confirm`)
            .set('Authorization', bearer)
            .send({ paymentMethodRef });

        expect(response.status).toBe(422);
    });

    it('answers 200 with the payment still in flight when the bank wants a challenge', async () => {
        const { bearer, paymentId } = await authenticateWithIntent();

        const response = await api()
            .post(`/payments/${paymentId}/confirm`)
            .set('Authorization', bearer)
            .send({ paymentMethodRef: 'pm_card_authentication_required' });

        /**
         * A 4xx here would tell the browser to stop, and the browser is the only thing that can
         * answer the challenge.
         */
        expect(response.status).toBe(200);
        expect(response.body.status).toBe('requires_action');
        // The answer replaces the stored payment: without `sync` the Finish button would vanish.
        expect(response.body.actions).toMatchObject({ pay: false, sync: true });
    });
});

describe('POST /payments/{id}/sync', () => {
    it('settles a payment the browser finished at the provider', async () => {
        const { bearer, paymentId } = await authenticateWithIntent();
        await api()
            .post(`/payments/${paymentId}/confirm`)
            .set('Authorization', bearer)
            .send({ paymentMethodRef: 'pm_card_authentication_required' });

        const response = await api()
            .post(`/payments/${paymentId}/sync`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.status).toBe('succeeded');
        expect(response.body.actions).toMatchObject({ pay: false, sync: false });
    });

    it('answers an already-succeeded payment as it stands, without asking the provider again', async () => {
        /**
         * Not the idempotency test its old name claimed — this calls sync exactly ONCE, against a
         * payment the confirm above already settled. What it actually pins is the terminal
         * early-return branch: a payment outside SETTLEABLE_PAYMENT_STATUSES is answered from the
         * row alone, spending no call to be told what it already knows.
         */
        const { bearer, paymentId } = await authenticateWithIntent();
        await api()
            .post(`/payments/${paymentId}/confirm`)
            .set('Authorization', bearer)
            .send({ paymentMethodRef: GOOD_METHOD });

        const response = await api()
            .post(`/payments/${paymentId}/sync`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.status).toBe('succeeded');
    });

    it('matches the error contract for a payment that does not exist', async () => {
        const { bearer } = await authenticateAs('user');

        const response = await api()
            .post(`/payments/${MISSING_ID}/sync`)
            .set('Authorization', bearer);

        expect(response.status).toBe(404);
    });
});

/** Posts a body with the signature a provider would have sent over those exact bytes. */
const deliver = (event: unknown, signature?: string, path = '/payments/webhook/fake') => {
    const body = JSON.stringify(event);
    return api()
        .post(path)
        .set('Content-Type', 'application/json')
        .set(WEBHOOK_SIGNATURE_HEADER, signature ?? signWebhookPayload(body))
        .send(body);
};

/**
 * An intent nobody has confirmed — the state a webhook normally arrives into. The reference is read
 * from the ROW, because it is deliberately not published.
 */
const preparedPayment = async () => {
    const { bearer, order, paymentId } = await authenticateWithIntent();
    const payment = await paymentRepository.findById(paymentId);
    return { bearer, order, paymentId, providerRef: String(payment!.providerRef) };
};

/**
 * The card steps spend a basket, so they ask `checkout:Cart`: an account whose address is not
 * proven is told to confirm it (`deniedCode`), not that it lacks permission in the abstract.
 */
describe('the card steps — who may pay', () => {
    it.each([
        ['POST /payments', '/payments', {}],
        ['POST /payments/{id}/confirm', `/payments/${MISSING_ID}/confirm`, {}],
        ['POST /payments/{id}/sync', `/payments/${MISSING_ID}/sync`, undefined]
    ])('%s refuses an unverified account with EMAIL_NOT_VERIFIED', async (_step, url, body) => {
        const { bearer } = await authenticateAsRole('unverified');

        // `sync` takes no body at all, and a body-less action refuses one with 415.
        const response = await api().post(url).set('Authorization', bearer).send(body);

        expect(response.status).toBe(403);
        expect(response.body.errors[0].code).toBe('EMAIL_NOT_VERIFIED');
    });

    // Refused first, challenged second: a caller who can never pass is not asked for a password.
    describe('with a session past the critical window', () => {
        afterEach(() => jest.useRealTimers());

        it.each([
            ['POST /payments', '/payments', {}],
            ['POST /payments/{id}/confirm', `/payments/${MISSING_ID}/confirm`, {}],
            ['POST /payments/{id}/sync', `/payments/${MISSING_ID}/sync`, undefined]
        ])(
            '%s still answers an unverified account 403 EMAIL_NOT_VERIFIED',
            async (_step, url, body) => {
                const bearer = await staleBearerFor(await createUser(), 'critical');

                const response = await api().post(url).set('Authorization', bearer).send(body);

                expect(response.status).toBe(403);
                expect(response.body.errors[0].code).toBe('EMAIL_NOT_VERIFIED');
            }
        );
    });
});

describe('POST /payments/webhook/{provider}', () => {
    it('answers 404 for a name no adapter is installed under, signed or not', async () => {
        const response = await deliver(
            { id: 'evt_unknown', providerRef: 'x' },
            undefined,
            '/payments/webhook/nobody'
        );

        expect(response.status).toBe(404);
    });

    it('settles a provider own payment even when the deployment now uses another provider', async () => {
        const { paymentId, providerRef } = await preparedPayment();
        setFakeOutcome(providerRef, { status: 'succeeded', cardLast4: '4242' });
        setEnvironment({ NODE_PAYMENT_PROVIDER: undefined });

        const response = await deliver({ id: `evt_${paymentId}`, providerRef });

        expect(response.status).toBe(204);
        expect((await paymentRepository.findById(paymentId))!.status).toBe('succeeded');
    });

    it('acknowledges an authentic delivery naming another provider payment, and settles nothing', async () => {
        const { paymentId, providerRef } = await preparedPayment();
        setFakeOutcome(providerRef, { status: 'succeeded', cardLast4: '4242' });
        // A second adapter under another name, verifying with the same reference scheme.
        registerPaymentProvider({ ...fakePaymentProvider, name: 'fake-b' });

        const response = await deliver(
            { id: `evt_${paymentId}`, providerRef },
            undefined,
            '/payments/webhook/fake-b'
        );

        expect(response.status).toBe(204);
        expect((await paymentRepository.findById(paymentId))!.status).not.toBe('succeeded');
    });

    it('settles what the provider answers for the named intent, with no session of any kind', async () => {
        const { paymentId, providerRef } = await preparedPayment();
        // The delivery says nothing about the outcome: the provider's own answer is what lands.
        setFakeOutcome(providerRef, { status: 'succeeded', cardLast4: '4242' });

        const response = await deliver({ id: `evt_${paymentId}`, providerRef });

        expect(response.status).toBe(204);
        const settled = await paymentRepository.findById(paymentId);
        expect(settled!.status).toBe('succeeded');
    });

    it('verifies the signature over the raw body whatever the case of the path', async () => {
        /**
         * Express routes `/Payments/Webhook` to the same handler; the raw-body allowlist must match
         * it too, or the handler sees no raw body and refuses a delivery that is validly signed.
         */
        const { paymentId, providerRef } = await preparedPayment();
        setFakeOutcome(providerRef, { status: 'succeeded', cardLast4: '4242' });

        const response = await deliver(
            { id: `evt_case_${paymentId}`, providerRef },
            undefined,
            '/Payments/Webhook/fake'
        );

        expect(response.status).toBe(204);
        const settled = await paymentRepository.findById(paymentId);
        expect(settled!.status).toBe('succeeded');
    });

    it('does not pay an order on the strength of a delivery alone', async () => {
        // No outcome at the provider for this intent: it answers `processing`, which moves nothing.
        const { paymentId, providerRef } = await preparedPayment();

        const response = await deliver({ id: `evt_${paymentId}`, providerRef });

        expect(response.status).toBe(204);
        const untouched = await paymentRepository.findById(paymentId);
        expect(untouched!.status).not.toBe('succeeded');
    });

    it('refuses a signed delivery whose providerRef is an operator, and settles nothing', async () => {
        // `{ "$ne": null }` would match EVERY payment if it reached the lookup unparsed.
        const { paymentId } = await preparedPayment();

        const response = await deliver({ id: 'evt_operator', providerRef: { $ne: null } });

        expect(response.status).toBe(400);
        const untouched = await paymentRepository.findById(paymentId);
        expect(untouched!.status).toBe('requires_confirmation');
    });

    it('refuses a signed delivery carrying a field the contract does not name', async () => {
        const { paymentId, providerRef } = await preparedPayment();
        setFakeOutcome(providerRef, { status: 'succeeded' });

        const response = await deliver({ id: 'evt_extra', providerRef, status: 'succeeded' });

        expect(response.status).toBe(400);
        const untouched = await paymentRepository.findById(paymentId);
        expect(untouched!.status).toBe('requires_confirmation');
    });

    it('answers 204 with no body, not the payment every other route answers', async () => {
        /**
         * A deliberate shape difference: the caller is a machine with no use for the payment back.
         * This is the assertion that catches a controller change that started leaking the payment
         * into the webhook's response.
         */
        const { providerRef } = await preparedPayment();

        const response = await deliver({ id: 'evt_envelope_shape', providerRef });

        expect(response.status).toBe(204);
        expect(response.body).toEqual({});
    });

    it('refuses a delivery nobody signed', async () => {
        const { providerRef } = await preparedPayment();

        const response = await deliver(
            { id: 'evt_forged', providerRef },
            `t=${Math.floor(Date.now() / 1000)},v1=${'0'.repeat(64)}`
        );

        expect(response.status).toBe(400);
    });

    it('applies a repeated delivery once', async () => {
        const { paymentId, providerRef, order } = await preparedPayment();
        setFakeOutcome(providerRef, { status: 'succeeded' });
        const event = { id: `evt_replay_${paymentId}`, providerRef };

        /**
         * What the conditional writes actually protect: `first`/`replay` alone answer 204 on both
         * branches, so a status-only assertion can never fail on a double settlement.
         */
        const commitSpy = jest.spyOn(inventoryService, 'commitForOrder');
        const statusChanges: unknown[] = [];
        onDomainEvent(ORDER_STATUS_CHANGED, (payload) => {
            if (payload.orderId === String(order._id)) statusChanges.push(payload);
        });

        const first = await deliver(event);
        const replay = await deliver(event);
        // The status change reaches its listener through the outbox, after the response.
        await settleOutboxNudges();

        // 204 either way — a provider reads anything else as a failed delivery and retries harder.
        expect(first.status).toBe(204);
        expect(replay.status).toBe(204);

        expect(commitSpy).toHaveBeenCalledTimes(1);
        expect(statusChanges).toHaveLength(1);
        commitSpy.mockRestore();
    });

    it('accepts an event about an intent it does not know, rather than making the provider retry', async () => {
        const response = await deliver({ id: 'evt_unknown', providerRef: 'fake_pi_nobody' });

        expect(response.status).toBe(204);
    });
});

describe('GET /orders/{id}/payments', () => {
    it('matches the contract for the caller`s own payment', async () => {
        const { bearer, order } = await authenticateWithIntent();

        const response = await api()
            .get(`/orders/${String(order._id)}/payments`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(1);
        expect(response.body.items[0].orderId).toBe(String(order._id));
    });

    // The instructions of a bank transfer are the payment's own, served to its buyer while it waits.
    it('serves a waiting bank transfer its instructions as nextAction', async () => {
        const { order, reference, customerBearer } = await transferOrderOf();

        const response = await api()
            .get(`/orders/${String(order._id)}/payments`)
            .set('Authorization', customerBearer);

        expect(response.status).toBe(200);
        expect(response.body.items[0]).toMatchObject({
            status: 'requires_action',
            method: 'bank_transfer',
            nextAction: { type: 'bank_transfer', reference }
        });
        expect(response.body.items[0]).not.toHaveProperty('transferReference');
        expect(response.body.items[0]).not.toHaveProperty('payBy');
    });

    it('answers an empty list, not a 404, when no payment exists yet', async () => {
        const { bearer, order } = await authenticateWithOrder();

        const response = await api()
            .get(`/orders/${String(order._id)}/payments`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ items: [] });
    });

    it('answers 404 for an order the caller cannot see', async () => {
        const { order } = await authenticateWithOrder();
        const { bearer: stranger } = await authenticateAsRole('editor');

        const response = await api()
            .get(`/orders/${String(order._id)}/payments`)
            .set('Authorization', stranger);

        expect(response.status).toBe(404);
    });
});

describe('GET /payments/{id}', () => {
    it('matches the contract for the payer, and never carries the clientSecret', async () => {
        const { bearer, paymentId } = await authenticateWithIntent();

        const response = await api().get(`/payments/${paymentId}`).set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.id).toBe(paymentId);
        expect(response.body).not.toHaveProperty('clientSecret');
    });

    it('hides another shopper`s payment behind the same 404 as a missing one', async () => {
        const { paymentId } = await authenticateWithIntent();
        const stranger = await authenticateAsRole('customer');

        const response = await api()
            .get(`/payments/${paymentId}`)
            .set('Authorization', stranger.bearer);
        const missing = await api()
            .get(`/payments/${MISSING_ID}`)
            .set('Authorization', stranger.bearer);

        expect(response.status).toBe(404);
        expect(missing.status).toBe(404);
    });

    it('lets a caller holding display:Payment read anyone`s', async () => {
        const { paymentId } = await authenticateWithIntent();
        const admin = await authenticateAs('admin');

        const response = await api()
            .get(`/payments/${paymentId}`)
            .set('Authorization', admin.bearer);

        expect(response.status).toBe(200);
        expect(response.body.id).toBe(paymentId);
    });

    it('answers 404 for an id nothing holds', async () => {
        const { bearer } = await authenticateAs('user');

        const response = await api().get(`/payments/${MISSING_ID}`).set('Authorization', bearer);

        expect(response.status).toBe(404);
    });
});

/** A fresh `Idempotency-Key` — the refund route refuses a request without one. */
const freshKey = (): string => randomUUID();

describe('POST /payments/{id}/refunds', () => {
    it('refuses the order`s own owner — the refund is staff-only', async () => {
        /**
         * "Own order" matters here specifically: a mis-ordered guard that checked ownership before
         * admin status would let exactly this caller through, and a stranger's order would not
         * have caught it.
         */
        const { bearer, paymentId } = await paidOrder();

        const response = await api()
            .post(`/payments/${paymentId}/refunds`)
            .set('Authorization', bearer);

        expect(response.status).toBe(403);
        // A refund never moves `status`, so the money is read from the fields that do move.
        const payment = await paymentRepository.findById(paymentId);
        expect(payment!.refunds).toHaveLength(0);
        expect(Number(payment!.amountRefunded)).toBe(0);
    });
});

describe('POST /payments/{id}/refunds — the operator', () => {
    it('refuses a lower-case currency with a 422 naming `currency`: the code is upper case', async () => {
        const { paymentId } = await paidOrder();
        const { bearer: adminBearer } = await authenticateAs('admin');

        const response = await api()
            .post(`/payments/${paymentId}/refunds`)
            .set('Authorization', adminBearer)
            .set('Idempotency-Key', freshKey())
            .send({ currency: 'eur' });

        expect(response.status).toBe(422);
        expect(JSON.stringify(response.body.errors)).toContain('currency');
        expect((await paymentRepository.findById(paymentId))!.refunds).toHaveLength(0);
    });

    it.each([
        ['a JSON number', 1],
        ['more places than EUR has', '0.005']
    ])('refuses a refund amount that is %s with a 422 naming `amount`', async (_label, amount) => {
        const { paymentId } = await paidOrder();
        const { bearer: adminBearer } = await authenticateAs('admin');

        const response = await api()
            .post(`/payments/${paymentId}/refunds`)
            .set('Authorization', adminBearer)
            .set('Idempotency-Key', freshKey())
            .send({ amount });

        expect(response.status).toBe(422);
        expect(JSON.stringify(response.body.errors)).toContain('amount');
        expect((await paymentRepository.findById(paymentId))!.refunds).toHaveLength(0);
    });

    it('answers 201 with the refund record and where it lives, and the payment reads refunded', async () => {
        const { paymentId } = await paidOrder();
        const { bearer: adminBearer } = await authenticateAs('admin');

        const response = await api()
            .post(`/payments/${paymentId}/refunds`)
            .set('Authorization', adminBearer)
            .set('Idempotency-Key', freshKey());

        expect(response.status).toBe(201);
        expect(response.body).toMatchObject({ status: 'succeeded', reason: 'goodwill' });
        expect(response.headers.location).toBe(
            `/payments/${paymentId}/refunds/${String(response.body.id)}`
        );
        /**
         * The payment is read again for the running totals: `status` stays `succeeded` after a
         * refund; `displayStatus` and `amountRefunded` say how much went back.
         */
        const reread = await api().get(`/payments/${paymentId}`).set('Authorization', adminBearer);
        expect(reread.body.status).toBe('succeeded');
        expect(reread.body.displayStatus).toBe('refunded');
        const payment = await paymentRepository.findById(paymentId);
        expect(payment!.amountRefunded).toBe(payment!.amount);
        expect(payment!.refunds).toHaveLength(1);
        expect(reread.body.actions).toEqual({
            pay: false,
            sync: false,
            refund: false,
            settleRefundByHand: [],
            cancelRefund: [],
            syncRefunds: true,
            recordLateTransfer: false
        });
    });

    it('answers 201 with a settled record when staff say the money already went back outside, the payer seeing no reference', async () => {
        const { paymentId, bearer } = await paidOrder();
        const { bearer: adminBearer } = await authenticateAs('admin');

        const response = await api()
            .post(`/payments/${paymentId}/refunds`)
            .set('Authorization', adminBearer)
            .set('Idempotency-Key', freshKey())
            .send({ paidOutside: { method: 'cash', reference: 'receipt 17' } });

        expect(response.status).toBe(201);
        expect(response.body).toMatchObject({
            status: 'succeeded',
            settledByHand: true,
            paidOutside: { method: 'cash', reference: 'receipt 17' }
        });
        const own = await api().get(`/payments/${paymentId}`).set('Authorization', bearer);
        expect(own.body.refunds[0].paidOutside).toEqual({ method: 'cash' });
    });

    it.each([
        ['a method the contract does not name', { method: 'card' }],
        ['an empty reference', { method: 'cash', reference: '' }]
    ])('refuses paidOutside with %s: 422, nothing recorded', async (_label, paidOutside) => {
        const { paymentId } = await paidOrder();
        const { bearer: adminBearer } = await authenticateAs('admin');

        const response = await api()
            .post(`/payments/${paymentId}/refunds`)
            .set('Authorization', adminBearer)
            .set('Idempotency-Key', freshKey())
            .send({ paidOutside });

        expect(response.status).toBe(422);
        expect((await paymentRepository.findById(paymentId))!.refunds).toHaveLength(0);
    });

    it('answers 201 with the failed record when the provider refuses, never a 5xx', async () => {
        const { paymentId } = await paidOrder();
        const { bearer: adminBearer } = await authenticateAs('admin');
        const stored = await paymentRepository.findById(paymentId);
        setFakeRefundFailure(String(stored?.providerRef), 'declined');
        const half = (Number(stored?.amount ?? 0) / 2).toFixed(2);
        const key = freshKey();

        const response = await api()
            .post(`/payments/${paymentId}/refunds`)
            .set('Authorization', adminBearer)
            .set('Idempotency-Key', key)
            .send({ amount: half });
        const replay = await api()
            .post(`/payments/${paymentId}/refunds`)
            .set('Authorization', adminBearer)
            .set('Idempotency-Key', key)
            .send({ amount: half });

        expect(response.status).toBe(201);
        expect(response.body).toMatchObject({
            status: 'failed',
            failureReason: 'declined',
            amount: half
        });
        expect(response.headers.location).toBe(
            `/payments/${paymentId}/refunds/${String(response.body.id)}`
        );
        // The same key replays the same 201 instead of opening a second record.
        expect(replay.status).toBe(201);
        expect(replay.body.id).toBe(response.body.id);
        const reread = await api().get(`/payments/${paymentId}`).set('Authorization', adminBearer);
        expect(reread.body.refunds).toHaveLength(1);
        expect(reread.body.actions.settleRefundByHand).toEqual([response.body.id]);
        setFakeRefundFailure(String(stored?.providerRef), undefined);
    });

    it('lets a second partial refund open beside a refused one', async () => {
        const { paymentId } = await paidOrder();
        const { bearer: adminBearer } = await authenticateAs('admin');
        const stored = await paymentRepository.findById(paymentId);
        setFakeRefundFailure(String(stored?.providerRef), 'lost_or_stolen_card');
        await api()
            .post(`/payments/${paymentId}/refunds`)
            .set('Authorization', adminBearer)
            .set('Idempotency-Key', freshKey())
            .send({ amount: (Number(stored?.amount ?? 0) / 2).toFixed(2) });
        setFakeRefundFailure(String(stored?.providerRef), undefined);

        const second = await api()
            .post(`/payments/${paymentId}/refunds`)
            .set('Authorization', adminBearer)
            .set('Idempotency-Key', freshKey())
            .send({ amount: (Number(stored?.amount ?? 0) / 4).toFixed(2) });

        expect(second.status).toBe(201);
        expect(second.body).toMatchObject({ status: 'succeeded' });
        const reread = await api().get(`/payments/${paymentId}`).set('Authorization', adminBearer);
        expect(reread.body.refunds).toHaveLength(2);
    });

    it('is gone at the old order-keyed address', async () => {
        const { order } = await paidOrder();
        const { bearer: adminBearer } = await authenticateAs('admin');

        const response = await api()
            .post(`/payments/orders/${String(order._id)}/refund`)
            .set('Authorization', adminBearer)
            .set('Idempotency-Key', freshKey());

        expect(response.status).toBe(404);
    });

    it('matches the error contract for a second refund — money comes back once', async () => {
        const { paymentId } = await paidOrder();
        const { bearer: adminBearer } = await authenticateAs('admin');
        await api()
            .post(`/payments/${paymentId}/refunds`)
            .set('Authorization', adminBearer)
            .set('Idempotency-Key', freshKey());

        const response = await api()
            .post(`/payments/${paymentId}/refunds`)
            .set('Authorization', adminBearer)
            .set('Idempotency-Key', freshKey());

        expect(response.status).toBe(409);
    });

    it('matches the error contract for a payment nobody holds', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .post(`/payments/${MISSING_ID}/refunds`)
            .set('Authorization', bearer)
            .set('Idempotency-Key', freshKey());

        expect(response.status).toBe(404);
    });

    it('refuses a refund with no Idempotency-Key, and returns nothing', async () => {
        const { paymentId } = await paidOrder();
        const { bearer: adminBearer } = await authenticateAs('admin');

        const response = await api()
            .post(`/payments/${paymentId}/refunds`)
            .set('Authorization', adminBearer);

        expect(response.status).toBe(400);
        expect(response.body.errors[0].code).toBe('IDEMPOTENCY_KEY_REQUIRED');
        const payment = await paymentRepository.findById(paymentId);
        expect(payment!.refunds).toHaveLength(0);
        expect(Number(payment!.amountRefunded)).toBe(0);
    });

    it('replays the first answer for the same key instead of refunding twice', async () => {
        const { paymentId } = await paidOrder();
        const { bearer: adminBearer } = await authenticateAs('admin');
        const key = freshKey();
        const refund = () =>
            api()
                .post(`/payments/${paymentId}/refunds`)
                .set('Authorization', adminBearer)
                .set('Idempotency-Key', key)
                .send({ amount: '5.00' });

        const first = await refund();
        const second = await refund();

        expect(first.status).toBe(201);
        expect(second.status).toBe(201);
        expect(second.headers['idempotent-replayed']).toBe('true');
        const payment = await paymentRepository.findById(paymentId);
        expect(payment!.refunds).toHaveLength(1);
        expect(payment!.amountRefunded).toBe('5.00');
    });
});

/** An operator's refund of a paid order, with the buyer's and the operator's sessions. */
const refundedPayment = async () => {
    const { bearer: buyerBearer, paymentId } = await paidOrder();
    const { bearer: adminBearer } = await authenticateAs('admin');
    const created = await api()
        .post(`/payments/${paymentId}/refunds`)
        .set('Authorization', adminBearer)
        .set('Idempotency-Key', freshKey());
    return { buyerBearer, adminBearer, paymentId, refundId: String(created.body.id) };
};

describe('GET /payments/{id}/refunds/{refundId}', () => {
    it('matches the contract for the payer and for display:Payment', async () => {
        const { buyerBearer, adminBearer, paymentId, refundId } = await refundedPayment();

        const own = await api()
            .get(`/payments/${paymentId}/refunds/${refundId}`)
            .set('Authorization', buyerBearer);
        const staff = await api()
            .get(`/payments/${paymentId}/refunds/${refundId}`)
            .set('Authorization', adminBearer);

        expect(own.status).toBe(200);
        expect(own.body).toMatchObject({ id: refundId, status: 'succeeded' });
        expect(own.body).not.toHaveProperty('providerRefundRef');
        expect(staff.status).toBe(200);
        expect(staff.body).toHaveProperty('providerRefundRef');
    });

    it('answers the same 404 for another shopper, an unknown refund and an unknown payment', async () => {
        const { paymentId, refundId } = await refundedPayment();
        const stranger = await authenticateAsRole('customer');

        const other = await api()
            .get(`/payments/${paymentId}/refunds/${refundId}`)
            .set('Authorization', stranger.bearer);
        const unknownRefund = await api()
            .get(`/payments/${paymentId}/refunds/${MISSING_ID}`)
            .set('Authorization', stranger.bearer);
        const unknownPayment = await api()
            .get(`/payments/${MISSING_ID}/refunds/${refundId}`)
            .set('Authorization', stranger.bearer);

        expect([other.status, unknownRefund.status, unknownPayment.status]).toEqual([
            404, 404, 404
        ]);
    });
});

/**
 * `create:Refund` and `create:Payment` carry `stepUp: critical` on the key, so the demand is the
 * kernel's, not the route's: it is only seen by sending a stale-but-usable session through the
 * real mount. A stolen access token is what this stops.
 */
/** A cash-paid order with its refund opened by an operator and left `pending`. */
const cashRefundOwed = async () => {
    const { bearer: adminBearer, user: admin } = await authenticateAs('admin');
    const { bearer: buyerBearer, order } = await authenticateWithOrder();
    const recorded = await api()
        .post(`/orders/${String(order._id)}/payments`)
        .set('Authorization', adminBearer)
        .send({ method: 'cash', reference: 'till-settle' });
    const paymentId = String(recorded.body.id);
    await api()
        .post(`/payments/${paymentId}/refunds`)
        .set('Authorization', adminBearer)
        .set('Idempotency-Key', freshKey());
    // The refund answers with its own record; the payment is read for what the tests pin on it.
    const refunded = await api().get(`/payments/${paymentId}`).set('Authorization', adminBearer);
    return { admin, adminBearer, buyerBearer, order, paymentId, refunded: refunded.body };
};

describe('POST /payments/{id}/refunds/{refundId}/settle', () => {
    it('leaves the refund pending and offers it to settle, then confirms it by hand', async () => {
        const { adminBearer, paymentId, refunded } = await cashRefundOwed();

        // The operator refund of a cash payment only opens the record.
        expect(refunded.refunds[0].settledByHand).toBeUndefined();
        expect(refunded.refunds[0].status).toBe('pending');
        expect(refunded.actions).toMatchObject({ refund: false });
        expect(refunded.actions.settleRefundByHand).toEqual([refunded.refunds[0].id]);

        const response = await api()
            .post(`/payments/${paymentId}/refunds/${String(refunded.refunds[0].id)}/settle`)
            .set('Authorization', adminBearer);

        expect(response.status).toBe(200);
        // The answer is the refund it settled; totals and actions are the payment's own read.
        expect(response.body).toMatchObject({
            id: refunded.refunds[0].id,
            status: 'succeeded',
            settledByHand: true
        });
        const reread = await api().get(`/payments/${paymentId}`).set('Authorization', adminBearer);
        expect(reread.body.displayStatus).toBe('refunded');
        expect(reread.body.actions.settleRefundByHand).toEqual([]);
    });

    it('answers 409 PAYMENT_REFUND_NOT_OPEN to the second operator', async () => {
        const { adminBearer, paymentId, refunded } = await cashRefundOwed();
        const path = `/payments/${paymentId}/refunds/${String(refunded.refunds[0].id)}/settle`;
        await api().post(path).set('Authorization', adminBearer);

        const response = await api().post(path).set('Authorization', adminBearer);

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('PAYMENT_REFUND_NOT_OPEN');
    });

    it('answers 404 for a refund the payment does not carry, and for a payment that does not exist', async () => {
        const { adminBearer, paymentId } = await cashRefundOwed();

        const noRefund = await api()
            .post(`/payments/${paymentId}/refunds/${MISSING_ID}/settle`)
            .set('Authorization', adminBearer);
        const noPayment = await api()
            .post(`/payments/${MISSING_ID}/refunds/${MISSING_ID}/settle`)
            .set('Authorization', adminBearer);

        expect(noRefund.status).toBe(404);
        expect(noPayment.status).toBe(404);
    });

    it('answers a stale session 401 REAUTH_REQUIRED and settles nothing', async () => {
        const { admin, paymentId, refunded } = await cashRefundOwed();
        const bearer = await staleBearerFor(admin, 'critical');

        const response = await api()
            .post(`/payments/${paymentId}/refunds/${String(refunded.refunds[0].id)}/settle`)
            .set('Authorization', bearer);

        expect(response.status).toBe(401);
        expect(response.body.errors[0].code).toBe('REAUTH_REQUIRED');
        const payment = await paymentRepository.findById(paymentId);
        expect(payment!.refunds[0].status).toBe('pending');
    });
});

describe('POST /payments/{id}/refunds/{refundId}/cancel', () => {
    const NOTE = 'refunded in the provider dashboard too';

    it('voids a pending refund: 200 with the failed record, the share released, nothing offered', async () => {
        const { adminBearer, paymentId, refunded } = await cashRefundOwed();
        expect(refunded.actions.cancelRefund).toEqual([refunded.refunds[0].id]);

        const response = await api()
            .post(`/payments/${paymentId}/refunds/${String(refunded.refunds[0].id)}/cancel`)
            .set('Authorization', adminBearer)
            .send({ note: NOTE });

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({
            id: refunded.refunds[0].id,
            status: 'failed',
            failureReason: 'canceled'
        });
        const reread = await api().get(`/payments/${paymentId}`).set('Authorization', adminBearer);
        expect(reread.body.actions).toMatchObject({
            refund: true,
            settleRefundByHand: [],
            cancelRefund: []
        });
        expect(reread.body.displayStatus).toBe('succeeded');
        const payment = await paymentRepository.findById(paymentId);
        expect(Number(payment!.amountRefunded)).toBe(0);
    });

    it('answers 409 PAYMENT_REFUND_NOT_OPEN to a second cancel', async () => {
        const { adminBearer, paymentId, refunded } = await cashRefundOwed();
        const path = `/payments/${paymentId}/refunds/${String(refunded.refunds[0].id)}/cancel`;
        await api().post(path).set('Authorization', adminBearer).send({ note: NOTE });

        const response = await api()
            .post(path)
            .set('Authorization', adminBearer)
            .send({ note: NOTE });

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('PAYMENT_REFUND_NOT_OPEN');
    });

    it('answers 409 PAYMENT_REFUND_IN_FLIGHT for a card refund the provider left unclear', async () => {
        const { paymentId } = await paidOrder();
        const { bearer: adminBearer } = await authenticateAs('admin');
        const stored = await paymentRepository.findById(paymentId);
        setFakeRefundFailure(String(stored?.providerRef), 'unknown');
        const refunded = await api()
            .post(`/payments/${paymentId}/refunds`)
            .set('Authorization', adminBearer)
            .set('Idempotency-Key', freshKey())
            .send({ amount: '5.00' });

        const response = await api()
            .post(`/payments/${paymentId}/refunds/${String(refunded.body.id)}/cancel`)
            .set('Authorization', adminBearer)
            .send({ note: NOTE });

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('PAYMENT_REFUND_IN_FLIGHT');
        setFakeRefundFailure(String(stored?.providerRef), undefined);
    });

    it('refuses a missing or empty note with 422: the audit must say why', async () => {
        const { adminBearer, paymentId, refunded } = await cashRefundOwed();
        const path = `/payments/${paymentId}/refunds/${String(refunded.refunds[0].id)}/cancel`;

        const missing = await api().post(path).set('Authorization', adminBearer).send({});
        const empty = await api().post(path).set('Authorization', adminBearer).send({ note: '' });

        expect(missing.status).toBe(422);
        expect(empty.status).toBe(422);
        expect((await paymentRepository.findById(paymentId))!.refunds[0].status).toBe('pending');
    });

    it('answers 404 for a refund the payment does not carry', async () => {
        const { adminBearer, paymentId } = await cashRefundOwed();

        const response = await api()
            .post(`/payments/${paymentId}/refunds/${MISSING_ID}/cancel`)
            .set('Authorization', adminBearer)
            .send({ note: NOTE });

        expect(response.status).toBe(404);
    });

    it('answers a stale session 401 REAUTH_REQUIRED and voids nothing', async () => {
        const { admin, paymentId, refunded } = await cashRefundOwed();
        const bearer = await staleBearerFor(admin, 'critical');

        const response = await api()
            .post(`/payments/${paymentId}/refunds/${String(refunded.refunds[0].id)}/cancel`)
            .set('Authorization', bearer)
            .send({ note: NOTE });

        expect(response.status).toBe(401);
        expect(response.body.errors[0].code).toBe('REAUTH_REQUIRED');
        expect((await paymentRepository.findById(paymentId))!.refunds[0].status).toBe('pending');
    });
});

/** A paid card order whose provider holds one more refund, made in its dashboard. */
const dashboardRefund = async () => {
    const { paymentId } = await paidOrder();
    const payment = await paymentRepository.findById(paymentId);
    addFakeExternalRefund(String(payment?.providerRef), {
        amount: '5.00',
        currency: 'EUR',
        status: 'succeeded'
    });
    return { paymentId };
};

describe('POST /payments/{id}/refunds/sync', () => {
    it('imports the refund the app missed once, and a second call changes nothing', async () => {
        const { paymentId } = await dashboardRefund();
        const { bearer: adminBearer } = await authenticateAs('admin');
        const path = `/payments/${paymentId}/refunds/sync`;

        const first = await api().post(path).set('Authorization', adminBearer);
        const second = await api().post(path).set('Authorization', adminBearer);

        expect(first.status).toBe(200);
        expect(first.body.refunds).toHaveLength(1);
        expect(first.body.refunds[0]).toMatchObject({ amount: '5.00', status: 'succeeded' });
        expect(second.status).toBe(200);
        expect(second.body.refunds).toHaveLength(1);
        const payment = await paymentRepository.findById(paymentId);
        expect(payment!.amountRefunded).toBe('5.00');
    });

    it('offers the control to a holder of create:Refund on a card payment, and not to a support agent who can only read', async () => {
        const { paymentId } = await paidOrder();
        const { bearer: adminBearer } = await authenticateAs('admin');
        const { bearer: supportBearer } = await authenticateAsRole('support');

        const staff = await api().get(`/payments/${paymentId}`).set('Authorization', adminBearer);
        const reader = await api()
            .get(`/payments/${paymentId}`)
            .set('Authorization', supportBearer);

        expect(staff.body.actions.syncRefunds).toBe(true);
        expect(reader.body.actions.syncRefunds).toBe(false);
    });

    it('answers a payment that has not succeeded unchanged, asking the provider for nothing', async () => {
        const { bearer, order } = await authenticateWithOrder();
        const intent = await api()
            .post('/payments')
            .set('Authorization', bearer)
            .send({ orderId: String(order._id) });
        const stored = await paymentRepository.findById(intent.body.id);
        addFakeExternalRefund(String(stored?.providerRef), {
            amount: '5.00',
            currency: 'EUR',
            status: 'succeeded'
        });
        const { bearer: adminBearer } = await authenticateAs('admin');
        const listed = jest.spyOn(fakePaymentProvider, 'listRefunds');

        const response = await api()
            .post(`/payments/${String(intent.body.id)}/refunds/sync`)
            .set('Authorization', adminBearer);

        expect(response.status).toBe(200);
        // The guard answers before the provider is asked: a payment that never succeeded has no refunds to find.
        expect(listed).not.toHaveBeenCalled();
        listed.mockRestore();
        expect(response.body.status).toBe('requires_confirmation');
        expect(response.body.refunds).toEqual([]);
        expect((await paymentRepository.findById(intent.body.id))!.refunds).toHaveLength(0);
    });

    it('refuses a caller who can only read payments (display:Payment), and imports nothing', async () => {
        const { paymentId } = await dashboardRefund();
        const { bearer } = await authenticateAsRole('support');

        const response = await api()
            .post(`/payments/${paymentId}/refunds/sync`)
            .set('Authorization', bearer);

        expect(response.status).toBe(403);
        expect((await paymentRepository.findById(paymentId))!.refunds).toHaveLength(0);
    });

    it('answers 404 for a payment that does not exist', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .post(`/payments/${MISSING_ID}/refunds/sync`)
            .set('Authorization', bearer);

        expect(response.status).toBe(404);
    });

    it('answers a stale session 401 REAUTH_REQUIRED and imports nothing', async () => {
        const { paymentId } = await dashboardRefund();
        const bearer = await staleBearerFor(
            await createAdminUser({ verifiedAt: new Date() }),
            'critical'
        );

        const response = await api()
            .post(`/payments/${paymentId}/refunds/sync`)
            .set('Authorization', bearer);

        expect(response.status).toBe(401);
        expect(response.body.errors[0].code).toBe('REAUTH_REQUIRED');
        expect((await paymentRepository.findById(paymentId))!.refunds).toHaveLength(0);
    });
});

describe('the money doors ask a fresh session of an operator', () => {
    afterEach(() => jest.useRealTimers());

    it('answers a stale refund 401 REAUTH_REQUIRED and returns nothing', async () => {
        const { paymentId } = await paidOrder();
        const bearer = await staleBearerFor(
            await createAdminUser({ verifiedAt: new Date() }),
            'critical'
        );

        const response = await api()
            .post(`/payments/${paymentId}/refunds`)
            .set('Authorization', bearer)
            .set('Idempotency-Key', freshKey());

        expect(response.status).toBe(401);
        expect(response.body.errors[0].code).toBe('REAUTH_REQUIRED');
        const payment = await paymentRepository.findById(paymentId);
        expect(payment!.refunds).toHaveLength(0);
    });

    it('answers a stale hand-recorded payment 401 REAUTH_REQUIRED and records nothing', async () => {
        const { order } = await authenticateWithOrder();
        const bearer = await staleBearerFor(
            await createAdminUser({ verifiedAt: new Date() }),
            'critical'
        );

        const response = await api()
            .post(`/orders/${String(order._id)}/payments`)
            .set('Authorization', bearer)
            .send({ method: 'cash', reference: 'stale-till' });

        expect(response.status).toBe(401);
        expect(response.body.errors[0].code).toBe('REAUTH_REQUIRED');
        expect(await paymentRepository.findByOrderId(String(order._id))).toBeNull();
    });
});

describe('POST /orders/{id}/payments', () => {
    it('matches the contract for recording money by hand', async () => {
        const { bearer: adminBearer } = await authenticateAs('admin');
        const { order } = await authenticateWithOrder();

        const response = await api()
            .post(`/orders/${String(order._id)}/payments`)
            .set('Authorization', adminBearer)
            .send({ method: 'cash', reference: 'till-1' });

        expect(response.status).toBe(201);
        expect(response.headers.location).toBe(`/payments/${String(response.body.id)}`);
        expect(response.body.status).toBe('succeeded');
        expect(response.body.provider).toBe('manual');
        expect(response.body.method).toBe('cash');
        // A succeeded payment answers `actions` without an order read: `pay` is false regardless.
        expect(response.body.actions).toEqual({
            pay: false,
            sync: false,
            refund: true,
            settleRefundByHand: [],
            cancelRefund: [],
            syncRefunds: false,
            recordLateTransfer: false
        });
    });

    // The row of a card intent nobody paid is converted, not inserted, so nothing was created.
    it('answers 200 when it converts the row of an unpaid card intent', async () => {
        const { bearer: adminBearer } = await authenticateAs('admin');
        const { bearer, order } = await authenticateWithOrder();
        await api()
            .post('/payments')
            .set('Authorization', bearer)
            .send({ orderId: String(order._id) });

        const response = await api()
            .post(`/orders/${String(order._id)}/payments`)
            .set('Authorization', adminBearer)
            .send({ method: 'cash', reference: 'till-2' });

        expect(response.status).toBe(200);
        expect(response.headers.location).toBeUndefined();
        expect(response.body.status).toBe('succeeded');
        expect(response.body.provider).toBe('manual');
    });

    it('matches the error contract for an order that does not exist', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .post(`/orders/${MISSING_ID}/payments`)
            .set('Authorization', bearer)
            .send({ method: 'cash' });

        expect(response.status).toBe(404);
    });

    it('matches the error contract for a method the contract does not allow', async () => {
        const { bearer } = await authenticateAs('admin');
        const { order } = await authenticateWithOrder();

        const response = await api()
            .post(`/orders/${String(order._id)}/payments`)
            .set('Authorization', bearer)
            .send({ method: 'crypto' });

        expect(response.status).toBe(422);
    });

    it('matches the error contract for an order already paid', async () => {
        const { bearer } = await authenticateAs('admin');
        const { order } = await authenticateWithOrder();
        await api()
            .post(`/orders/${String(order._id)}/payments`)
            .set('Authorization', bearer)
            .send({ method: 'cash' });

        const response = await api()
            .post(`/orders/${String(order._id)}/payments`)
            .set('Authorization', bearer)
            .send({ method: 'cash' });

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('PAYMENT_ORDER_NOT_PAYABLE');
    });
});

describe('GET /payments?transferReference=', () => {
    it('matches the contract for the payment a reference names, spaced and lowercase included', async () => {
        const { bearer } = await authenticateAs('admin');
        const { order, reference } = await transferOrderOf();
        const typed = reference.replaceAll(/(.{4})/g, '$1 ').toLowerCase();

        const response = await api()
            .get('/payments')
            .query({ transferReference: typed })
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items.map((row: { orderId: string }) => row.orderId)).toEqual([
            String(order._id)
        ]);
    });

    it('answers an empty list for a reference that fails its check digits', async () => {
        const { bearer } = await authenticateAs('admin');
        const { reference } = await transferOrderOf();
        const lastChar = reference.at(-1)!;
        const typo = `${reference.slice(0, -1)}${lastChar === '0' ? '1' : '0'}`;

        const response = await api()
            .get('/payments')
            .query({ transferReference: typo })
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toEqual([]);
    });

    it('answers the same for POST /payments/search', async () => {
        const { bearer } = await authenticateAs('admin');
        const { order, reference } = await transferOrderOf();

        const response = await api()
            .post('/payments/search')
            .set('Authorization', bearer)
            .send({ transferReference: reference });

        expect(response.status).toBe(200);
        expect(response.body.items.map((row: { orderId: string }) => row.orderId)).toEqual([
            String(order._id)
        ]);
    });

    it('is gone at the old lookup address', async () => {
        const { bearer } = await authenticateAs('admin');
        const { reference } = await transferOrderOf();

        const response = await api()
            .get('/payments/order-by-reference')
            .query({ ref: reference })
            .set('Authorization', bearer);

        // `/payments/{id}` now answers the segment, as a payment id that is not one.
        expect(response.status).toBe(404);
    });
});

describe('the staff Payments page', () => {
    it('GET /payments matches the contract for staff, and carries the provider reference', async () => {
        const { order } = await paidOrder();
        const { bearer: adminBearer } = await authenticateAs('admin');

        const response = await api()
            .get('/payments?displayStatus=succeeded&sort=-amount&amountMin=1')
            .set('Authorization', adminBearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(1);
        expect(response.body.items[0]).toMatchObject({
            orderId: String(order._id),
            displayStatus: 'succeeded',
            providerRef: expect.any(String) as string,
            orderNumber: order.orderNumber
        });
    });

    it('GET /payments?sort=payBy orders awaiting transfers by deadline, either way', async () => {
        const { payment: later } = await openTransferOrder({
            user: await createUser({ email: 'later@example.com' }),
            holdHours: 72
        });
        const { payment: sooner } = await openTransferOrder({
            user: await createUser({ email: 'sooner@example.com' }),
            holdHours: 5
        });
        const { bearer } = await authenticateAs('admin');
        const ids = (sort: string) =>
            api()
                .get(`/payments?method=bank_transfer&displayStatus=incomplete&sort=${sort}`)
                .set('Authorization', bearer)
                .then((response) => {
                    expect(response.status).toBe(200);
                    return (response.body.items as { id: string }[]).map((row) => row.id);
                });

        expect(await ids('payBy')).toEqual([String(sooner._id), String(later._id)]);
        expect(await ids('-payBy')).toEqual([String(later._id), String(sooner._id)]);
    });

    it('POST /payments/search answers what GET /payments does', async () => {
        await paidOrder();
        const { bearer: adminBearer } = await authenticateAs('admin');

        const response = await api()
            .post('/payments/search')
            .set('Authorization', adminBearer)
            .send({ displayStatus: 'succeeded', amountMin: '1.00' });

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(1);
    });

    it('refuses a customer all four reads', async () => {
        const { bearer } = await authenticateWithOrder();

        const responses = await Promise.all([
            api().get('/payments').set('Authorization', bearer),
            api().post('/payments/search').set('Authorization', bearer).send({}),
            api().get('/payments/refunds').set('Authorization', bearer),
            api().get('/payments/attention').set('Authorization', bearer)
        ]);

        expect(responses.map((response) => response.status)).toEqual([403, 403, 403, 403]);
    });

    it('answers 422 for a status that is not a label', async () => {
        const { bearer: adminBearer } = await authenticateAs('admin');

        const response = await api()
            .get('/payments?displayStatus=paid')
            .set('Authorization', adminBearer);

        expect(response.status).toBe(422);
    });

    it('GET /payments/refunds lists a refund once an operator has made one', async () => {
        const { order, paymentId } = await paidOrder();
        const { bearer: adminBearer } = await authenticateAs('admin');
        await api()
            .post(`/payments/${paymentId}/refunds`)
            .set('Authorization', adminBearer)
            .set('Idempotency-Key', freshKey());

        const response = await api().get('/payments/refunds').set('Authorization', adminBearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toEqual([
            expect.objectContaining({
                orderId: String(order._id),
                status: 'succeeded',
                reason: 'goodwill',
                providerRefundRef: expect.any(String) as string
            })
        ]);
    });

    it('GET /payments/attention matches the contract, empty when nothing is stuck', async () => {
        const { bearer: adminBearer } = await authenticateAs('admin');

        const response = await api().get('/payments/attention').set('Authorization', adminBearer);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ items: [] });
    });

    it('GET /payments/attention names a payment refunded past what was paid, even with no refund open', async () => {
        const { paymentId } = await paidOrder();
        const { bearer: adminBearer } = await authenticateAs('admin');
        await api()
            .post(`/payments/${paymentId}/refunds`)
            .set('Authorization', adminBearer)
            .set('Idempotency-Key', freshKey())
            .send({ paidOutside: { method: 'cash' } });
        const payment = await paymentRepository.findById(paymentId);
        addFakeExternalRefund(String(payment?.providerRef), {
            amount: '5.00',
            currency: 'EUR',
            status: 'succeeded'
        });
        await api().post(`/payments/${paymentId}/refunds/sync`).set('Authorization', adminBearer);

        const response = await api().get('/payments/attention').set('Authorization', adminBearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toEqual([
            expect.objectContaining({ kind: 'over_refunded', paymentId, exceedsBy: '5.00' })
        ]);
    });

    it('a signed dispute delivery is acknowledged, shown to staff, and closes the refund door', async () => {
        const { paymentId } = await paidOrder();
        const { bearer: adminBearer } = await authenticateAs('admin');
        const payment = await paymentRepository.findById(paymentId);

        const delivered = await deliver(disputeEvent(String(payment!.providerRef)));
        const read = await api().get(`/payments/${paymentId}`).set('Authorization', adminBearer);
        const attention = await api().get('/payments/attention').set('Authorization', adminBearer);
        const filtered = await api()
            .get('/payments')
            .query({ disputed: true })
            .set('Authorization', adminBearer);
        const refused = await api()
            .post(`/payments/${paymentId}/refunds`)
            .set('Authorization', adminBearer)
            .set('Idempotency-Key', freshKey());

        expect(delivered.status).toBe(204);
        expect(read.body.disputes).toEqual([
            expect.objectContaining({ disputeRef: 'dp_contract', status: 'needs_response' })
        ]);
        expect(read.body.actions.refund).toBe(false);
        expect(attention.body.items).toEqual([
            expect.objectContaining({
                kind: 'dispute_needs_response',
                disputeId: 'dp_contract',
                dueBy: '2026-10-20T10:00:00.000Z'
            })
        ]);
        expect(filtered.body.items).toHaveLength(1);
        expect(refused.status).toBe(409);
        expect(refused.body.errors[0].code).toBe('PAYMENT_DISPUTED');
    });

    it('keeps the dispute off the payer`s own read of the payment', async () => {
        const { paymentId, bearer } = await paidOrder();
        const payment = await paymentRepository.findById(paymentId);
        await deliver(disputeEvent(String(payment!.providerRef)));

        const response = await api().get(`/payments/${paymentId}`).set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.disputes).toBeUndefined();
    });

    it('refuses a dispute delivery with a kind the contract does not name', async () => {
        const { paymentId } = await paidOrder();
        const payment = await paymentRepository.findById(paymentId);

        const response = await deliver(
            disputeEvent(String(payment!.providerRef), { kind: 'surprise' })
        );

        expect(response.status).toBe(400);
        expect((await paymentRepository.findById(paymentId))!.disputes).toHaveLength(0);
    });
});
