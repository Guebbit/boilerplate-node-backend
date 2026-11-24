/**
 * `installDemo`'s routes (`scenarios/support/demo.ts`), mounted on a throwaway Express app rather
 * than the real `src/app.ts` — except for the first case below, which imports the real app instead.
 * That case proves production has no such routes: `createApp()` with no extension answers 404.
 * What the rest of this file proves is the route HANDLERS — the body validation and the status
 * codes a caller sees once mounted.
 */

import express from 'express';
import request from 'supertest';
import { setupTestDb } from '@tests/setup-test-db';
import { api } from '@tests/http';
import { emptyFileSandbox } from '@tests/file-sandbox';
import { setEnvironment } from '@tests/environment';
import { installDemo } from '@scenarios/support/demo';
import { resolveJobs } from '@kernel/registry';
import { enabledModules } from '../../../src/modules';
import { installRequestParsing, installSecurity } from '@app/security';
import { installRequestContext } from '@app/request-context';
import { installRoutes } from '@app/routes';
import { installErrorHandling } from '@app/error-handling';
import { registerDemoClock, type DemoClock } from '@scenarios/support/demo-clock';
import { productModel } from '@modules/products/model';
import { orderModel } from '@modules/orders/model';
import { createUser } from '@modules/users/tests/factories';
import { createProduct } from '@modules/products/tests/factories';
import { createOrder, toOrderItem, detachOrderUserId } from '@modules/orders/tests/factories';
import { payByCard } from '@modules/payments/tests/factories';
import { paymentModel } from '@modules/payments/model';
import { rateLimitStore } from '@infrastructure/http/middlewares/rate-limit-store';
import { fakePaymentProvider } from '@scenarios/support/doubles/payments/fake';
import { asStub } from '@tests/stub';
import { OrderStatus } from '@types';

/**
 * A one-shot switch: the next database step of a restore (`emptyDatabase()` for a scenario that is
 * not built yet, `restoreDatabaseCopy()` for one already cached) rejects instead of doing its real
 * work, then un-arms itself. Failing whichever comes first keeps the case independent of which
 * scenarios an earlier test built. Named `mock*` — `jest.mock` below is hoisted above this file's imports and may
 * only close over identifiers with that prefix (see `tests/integration/two-factor.test.ts`).
 */
const mockFailNextEmptyDatabase = { armed: false };

jest.mock('@scenarios/support/database-snapshot', () => {
    const actual = jest.requireActual<typeof import('@scenarios/support/database-snapshot')>(
        '@scenarios/support/database-snapshot'
    );

    return {
        ...actual,
        emptyDatabase: () => {
            if (!mockFailNextEmptyDatabase.armed) return actual.emptyDatabase();
            mockFailNextEmptyDatabase.armed = false;
            return Promise.reject(new Error('emptyDatabase failed on purpose'));
        },
        restoreDatabaseCopy: (copy: Parameters<typeof actual.restoreDatabaseCopy>[0]) => {
            if (!mockFailNextEmptyDatabase.armed) return actual.restoreDatabaseCopy(copy);
            mockFailNextEmptyDatabase.armed = false;
            return Promise.reject(new Error('restoreDatabaseCopy failed on purpose'));
        }
    };
});

setupTestDb();

// Whatever a case left armed must not fail the next scenario build.
afterEach(() => {
    mockFailNextEmptyDatabase.armed = false;
});

// A `shop` build uploads a replacement product picture through the real route — the file is this test's to remove.
afterAll(emptyFileSandbox);

/**
 * The default (no `scenario` in the body) reseeds `shop`, whose products write translations
 * through the same manifest a real write validates against. `@tests/http`'s `api` import (above)
 * already pulls in the real `src/app.ts`, which registers every enabled module — including
 * `products`' own `translatables` declaration — at import time, so nothing here builds that
 * lookup by hand.
 */

/**
 * A throwaway app carrying the demo surface and nothing else — enough for every case whose
 * subject is the route HANDLER: the body validation and the status codes a caller sees.
 */
const testApp = () => {
    const app = express();
    app.use(express.json());
    installDemo(app, resolveJobs(enabledModules));
    return app;
};

/**
 * The same, plus the whole API behind it.
 *
 * Needed by exactly one case below, and the reason is what the demo profile now is: building
 * `shop` DRIVES the application — `POST /account/login`, `POST /cart/checkout` and two hundred
 * more — against the app `installDemo` was handed. An app carrying only `/__test/*` answers 404
 * to every one of them.
 */
const drivableApp = () => {
    const app = express();
    /**
     * The same installs `src/app.ts` makes, in the same order — `installRequestParsing` is what
     * parses a JSON body, so the flows' first login 500s without it.
     */
    installSecurity(app);
    installRequestParsing(app);
    installRequestContext(app);
    installDemo(app, resolveJobs(enabledModules));
    installRoutes(app);
    installErrorHandling(app);
    return app;
};

describe('production has no demo surface', () => {
    it('answers 404 from an app built without the demo extension', async () => {
        /**
         * The real app, not `testApp()` above: `testApp()` calls `installDemo` directly, which
         * is exactly the extension this case proves a plain `createApp()` does not carry.
         */
        const response = await api().post('/__test/restore');

        expect(response.status).toBe(404);
    });
});

describe('POST /__test/restore', () => {
    it('refuses a scenario name it does not know, with a 400', async () => {
        const response = await request(testApp())
            .post('/__test/restore')
            .send({ scenario: 'not-a-real-scenario' });

        expect(response.status).toBe(400);
        // The levers refuse in the API's own problem details, naming the scenario.
        expect(response.type).toBe('application/problem+json');
        expect(response.body.errors[0].message).toContain('not-a-real-scenario');
    });

    it('reads an empty scenario name as the default, not as an unknown one', async () => {
        const app = drivableApp();

        const response = await request(app).post('/__test/restore').send({ scenario: '' });

        expect(response.status).toBe(204);
        await expect(request(app).get('/__test/scenario')).resolves.toMatchObject({
            body: { scenario: 'shop' }
        });
    }, 120_000);

    it('defaults to the shop scenario on an empty body', async () => {
        const response = await request(drivableApp()).post('/__test/restore').send({});

        expect(response.status).toBe(204);
        await expect(productModel.countDocuments()).resolves.toBeGreaterThan(0);
        // Orders are not seeded by anything: their presence is what says the flows really ran.
        await expect(orderModel.countDocuments()).resolves.toBeGreaterThan(0);
    }, 120_000);

    it('answers 500 when the seed itself fails, and leaves the outbox untouched', async () => {
        mockFailNextEmptyDatabase.armed = true;
        const app = testApp();

        const response = await request(app).post('/__test/restore').send({ scenario: 'blank' });

        expect(response.status).toBe(500);

        setEnvironment({ NODE_MAIL_TRANSPORT: 'outbox' });
        const emails = await request(testApp()).get('/__test/emails');
        expect(emails.body).toEqual({ emails: [] });
    });
});

/** Builds an initialised store on a window long enough to outlive the test. */
const spentStore = (escalation?: { limit: number; doublings: number }) => {
    const store = rateLimitStore('restore-test', 'memory', escalation);
    store.init(asStub<Parameters<typeof store.init>[0]>({ windowMs: 600_000 }));
    return store;
};

describe('POST /__test/restore and the limiter counters', () => {
    it.each([
        ['a flat budget', undefined],
        ['an escalating one, lockout and strikes included', { limit: 1, doublings: 2 }]
    ])('gives %s a full allowance again', async (_label, escalation) => {
        const store = spentStore(escalation);
        // Past the cap of 1 when escalating, so a strike is on record too.
        await store.increment('k');
        await store.increment('k');

        await request(testApp()).post('/__test/restore').send({ scenario: 'blank' });

        await expect(store.increment('k')).resolves.toMatchObject({ totalHits: 1 });
    });
});

describe('GET /__test/jobs', () => {
    it('lists every job the enabled modules declare, by its lever name', async () => {
        const response = await request(testApp()).get('/__test/jobs');

        expect(response.status).toBe(200);
        expect(response.body.jobs).toEqual(
            expect.arrayContaining(['reap-orders', 'reap-account-exports', 'sweep-webhook-retries'])
        );
    });
});

describe('POST /__test/jobs/:name', () => {
    it('refuses a job it does not carry, with a 404', async () => {
        const response = await request(testApp()).post('/__test/jobs/not-a-job');

        expect(response.status).toBe(404);
    });

    it('does not mistake an inherited property for a job', async () => {
        const response = await request(testApp()).post('/__test/jobs/constructor');

        expect(response.status).toBe(404);
    });

    it('reap-orders scrubs an order past its retention window and says how many', async () => {
        const user = await createUser();
        const product = await createProduct();
        // Canceled and never paid: the one unpaid state the sweep scrubs at once.
        const order = await createOrder(user, [toOrderItem(product, 1)], {
            status: OrderStatus.canceled
        });
        await detachOrderUserId(String(user._id), new Date(Date.now() - 1000));

        const response = await request(testApp()).post('/__test/jobs/reap-orders');

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ job: 'reap-orders', result: 1 });
        const scrubbed = await orderModel.findById(order._id);
        expect(scrubbed?.email).toBe('anonymized@deleted.invalid');
    });

    it('answers 0 when nothing is due', async () => {
        const response = await request(testApp()).post('/__test/jobs/reap-orders');

        expect(response.body).toEqual({ job: 'reap-orders', result: 0 });
    });
});

/** Asks the fake provider for a refund against the given reference. */
const attemptRefund = (providerRef: string) =>
    fakePaymentProvider.refund(
        providerRef,
        { amount: '100.00', currency: 'eur' },
        { idempotencyKey: 'lever-test', refundId: 'lever-record', createdAt: new Date() }
    );

describe('POST /__test/payments/refund-failure', () => {
    it('makes the order’s refunds refuse until the failure is lifted with null', async () => {
        const user = await createUser();
        const order = await createOrder(user, [toOrderItem(await createProduct(), 1)]);
        await payByCard(order, user);
        const payment = await paymentModel.findOne({ orderId: order._id });
        const providerRef = payment!.providerRef!;

        const set = await request(testApp())
            .post('/__test/payments/refund-failure')
            .send({ orderId: String(order._id), reason: 'provider_unavailable' });
        await expect(attemptRefund(providerRef)).rejects.toThrow();
        const lifted = await request(testApp())
            .post('/__test/payments/refund-failure')
            .send({ orderId: String(order._id), reason: null });

        expect([set.status, lifted.status]).toEqual([204, 204]);
        await expect(attemptRefund(providerRef)).resolves.toEqual({
            refundRef: 're_fake_lever-test',
            status: 'succeeded'
        });
    });

    it('answers 404 for an order without a payment, and 400 for a reason it does not know', async () => {
        const unknown = await request(testApp())
            .post('/__test/payments/refund-failure')
            .send({ orderId: '64b64b64b64b64b64b64b64b', reason: 'declined' });
        const bad = await request(testApp())
            .post('/__test/payments/refund-failure')
            .send({ orderId: '64b64b64b64b64b64b64b64b', reason: 'because' });

        expect(unknown.status).toBe(404);
        expect(bad.status).toBe(400);
    });
});

describe('POST /__test/payments/dispute', () => {
    it('opens a chargeback for the whole payment, then moves the same dispute along', async () => {
        const user = await createUser();
        const order = await createOrder(user, [
            toOrderItem(await createProduct({ price: '25.00' }), 2)
        ]);
        await payByCard(order, user);

        const opened = await request(testApp())
            .post('/__test/payments/dispute')
            .send({ orderId: String(order._id) });
        const lost = await request(testApp())
            .post('/__test/payments/dispute')
            .send({ orderId: String(order._id), status: 'lost' });

        expect([opened.status, lost.status]).toEqual([204, 204]);
        const payment = await paymentModel.findOne({ orderId: order._id });
        expect(payment?.disputes).toHaveLength(1);
        expect(payment?.disputes[0]).toMatchObject({
            disputeRef: 'dp_demo',
            kind: 'chargeback',
            status: 'lost',
            amount: '50.00',
            currency: payment?.currency
        });
    });

    it('answers 404 for an order without a payment, and 400 for a status it does not know', async () => {
        const unknown = await request(testApp())
            .post('/__test/payments/dispute')
            .send({ orderId: '64b64b64b64b64b64b64b64b' });
        const bad = await request(testApp())
            .post('/__test/payments/dispute')
            .send({ orderId: '64b64b64b64b64b64b64b64b', status: 'because' });

        expect(unknown.status).toBe(404);
        expect(bad.status).toBe(400);
    });
});

describe('GET /__test/emails', () => {
    it('answers the outbox as JSON, empty on a freshly reset one', async () => {
        setEnvironment({ NODE_MAIL_TRANSPORT: 'outbox' });

        const response = await request(testApp()).get('/__test/emails');

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ emails: [] });
    });

    it('is absent when the mail goes by SMTP, so a live run cannot read "nothing was sent"', async () => {
        setEnvironment({ NODE_MAIL_TRANSPORT: 'smtp' });

        const response = await request(testApp()).get('/__test/emails');

        expect(response.status).toBe(404);
    });
});

/** A recording stand-in: the route's job is validation and plumbing, not time. */
const stubClock = (): DemoClock & { advanced: number[]; resets: number } => {
    const clock = {
        advanced: [] as number[],
        resets: 0,
        now: () => new Date('2030-01-01T00:00:00.000Z'),
        offsetMs: () => clock.advanced.reduce((total, ms) => total + ms, 0),
        advance: (ms: number) => {
            clock.advanced.push(ms);
        },
        reset: () => {
            clock.resets += 1;
        }
    };
    return clock;
};

describe('/__test/clock', () => {
    afterEach(() => {
        registerDemoClock(undefined);
    });

    it('answers 501 on both verbs when the process installed no clock', async () => {
        const app = testApp();

        await expect(request(app).get('/__test/clock')).resolves.toMatchObject({ status: 501 });
        await expect(
            request(app).post('/__test/clock').send({ advanceMs: 1000 })
        ).resolves.toMatchObject({ status: 501 });
    });

    it('reads the clock', async () => {
        registerDemoClock(stubClock());

        const response = await request(testApp()).get('/__test/clock');

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ now: '2030-01-01T00:00:00.000Z', offsetMs: 0 });
    });

    it('moves it forward by advanceMs and reports the new offset', async () => {
        const clock = stubClock();
        registerDemoClock(clock);

        const response = await request(testApp()).post('/__test/clock').send({ advanceMs: 5000 });

        expect(response.status).toBe(200);
        expect(clock.advanced).toEqual([5000]);
        expect(response.body).toMatchObject({ offsetMs: 5000 });
    });

    it.each([
        ['a negative number', { advanceMs: -1 }],
        ['a string', { advanceMs: '5000' }],
        ['nothing', {}]
    ])('refuses %s, without touching the clock', async (_label, body) => {
        const clock = stubClock();
        registerDemoClock(clock);

        const response = await request(testApp()).post('/__test/clock').send(body);

        expect(response.status).toBe(400);
        expect(clock.advanced).toEqual([]);
    });

    it('is put back by a restore', async () => {
        const clock = stubClock();
        registerDemoClock(clock);

        await request(testApp()).post('/__test/restore').send({ scenario: 'blank' });

        expect(clock.resets).toBe(1);
    });
});
