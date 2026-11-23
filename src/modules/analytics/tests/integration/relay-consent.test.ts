/**
 * @module
 * The relay's closed set, on what holds whichever modules are deployed: an event no module declares
 * never reaches the provider, consent or not. Which status says so depends on the deployment — a
 * contract that lists the declared events answers 422, one that lists none (the core alone) has
 * nothing to refuse against and the relay drops the event with its 204 — so the invariant is the
 * capture, and that no answer is an error of ours.
 *
 * The shop's declared events (`product_viewed`, `products_searched`) and the 204 answer are in
 * `src/modules/products/tests/integration/analytics-relay.test.ts`; the gate itself, per provider,
 * is in `tests/unit/infrastructure/observability/analytics.test.ts`.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { api } from '@tests/http';
import { setEnvironment } from '@tests/environment';
import {
    resetAnalyticsProvider,
    resolveAnalyticsProvider
} from '@infrastructure/observability/analytics';

setupTestDb();

/** What the provider was asked to capture. */
let capture: jest.SpyInstance;

beforeEach(() => {
    setEnvironment({ NODE_ANALYTICS_PROVIDER: 'none' });
    setEnvironment({ NODE_ANALYTICS_REQUIRE_CONSENT: 'true' });
    resetAnalyticsProvider();
    capture = jest.spyOn(resolveAnalyticsProvider(), 'capture');
});

afterEach(() => {
    jest.restoreAllMocks();
    resetAnalyticsProvider();
});

describe('POST /analytics/events', () => {
    it.each([
        ['with consent', { 'Analytics-Consent': 'true' }],
        ['without consent', {}]
    ])('drops an event no module declares, %s, and captures nothing', async (_label, headers) => {
        const response = await api()
            .post('/analytics/events')
            .set(headers)
            .send({ event: 'no_such_event' });

        expect([204, 422]).toContain(response.status);
        expect(capture).not.toHaveBeenCalled();
    });

    it('drops a body with no event name at all', async () => {
        const response = await api()
            .post('/analytics/events')
            .set('Analytics-Consent', 'true')
            .send({});

        expect([204, 422]).toContain(response.status);
        expect(capture).not.toHaveBeenCalled();
    });
});
