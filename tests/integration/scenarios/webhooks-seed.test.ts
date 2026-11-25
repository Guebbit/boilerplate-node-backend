/**
 * @module
 * The demo's seeded webhook subscription (`scenarios/webhooks.ts`) is an ordinary, editable one.
 *
 * Every webhook URL is `https://`, the demo's included, so the row the seeder writes straight to
 * the database must be one the contract's own edit body accepts and the service saves — a record
 * its own form cannot save is the failure this guards. The sink's origin is exempt from the
 * private-address check only (registered below, as the development doubles do), which is why a loopback
 * `https://` URL passes here at all.
 */

import tls from 'node:tls';
import { UpdateWebhookSubscriptionBody } from '@api/schemas.zod';
import { setupTestDb } from '@tests/setup-test-db';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { callerAs } from '@tests/callers';
import { webhookSubscriptionRepository } from '@modules/webhooks/repository';
import { update } from '@modules/webhooks/services/subscriptions';
import { seedWebhooksCollection } from '@scenarios/webhooks';
import { setEnvironment } from '@tests/environment';
import { registerWebhookSinkExemption } from '@scenarios/support/doubles/webhook-sink';
import { clearSsrfExemptOrigins } from '@infrastructure/adapters/ssrf-exemptions';
import { UNSCOPED } from '@infrastructure/persistence/create-repository';

setupTestDb();

/** The sink's address as the live recipe and `.env-example` give it. */
const SINK_URL = 'https://127.0.0.1:3070';

/** The roots this process trusted before the sink's CA was added to them. */
const ORIGINAL_ROOTS = tls.getCACertificates('default');

/** What a manager's edit request runs as, in the tenant the seeder writes into. */
const context = {
    caller: { ...callerAs('manager'), tenantId: DEPLOYMENT_TENANT_ID },
    analyticsConsent: false
};

beforeEach(() => {
    setEnvironment({ NODE_WEBHOOK_DEMO_SINK_URL: SINK_URL });
    /**
     * What the development doubles do for a process that has the sink configured: the sink is on
     * loopback, which the SSRF guard refuses unless its origin is registered.
     */
    registerWebhookSinkExemption();
});

afterEach(() => {
    clearSsrfExemptOrigins();
    /**
     * Node >= 24.5: puts the process-wide roots back, so the sink's CA never outlives this file
     * in a runner that shares the process (`--runInBand`, Stryker).
     * https://nodejs.org/api/tls.html#tlssetdefaultcacertificatescerts
     */
    tls.setDefaultCACertificates(ORIGINAL_ROOTS);
});

/** Seed, then read the one subscription it wrote. */
const seededSubscription = () =>
    seedWebhooksCollection()
        .then(() => webhookSubscriptionRepository.search({}, UNSCOPED, { _id: 1 }))
        .then(({ items }) => {
            const [subscription] = items;
            if (!subscription) throw new Error('the seeder wrote no subscription');
            return subscription;
        });

describe('seedWebhooksCollection', () => {
    it('seeds nothing while no sink is configured', async () => {
        setEnvironment({ NODE_WEBHOOK_DEMO_SINK_URL: undefined });

        await expect(seedWebhooksCollection()).resolves.toEqual([]);
    });

    it('points the subscription at the sink over https', async () => {
        const subscription = await seededSubscription();

        expect(subscription.url).toMatch(/^https:\/\/127\.0\.0\.1:3070\/[\da-f-]{36}$/);
    });

    it("writes a URL the contract's edit body accepts", async () => {
        const subscription = await seededSubscription();

        const body = UpdateWebhookSubscriptionBody.safeParse({
            url: subscription.url,
            description: 'edited in the form'
        });

        expect(body.success).toBe(true);
    });

    it('saves an edit that moves the URL on the sink host', async () => {
        const subscription = await seededSubscription();

        const result = await update(
            subscription.id,
            { url: `${SINK_URL}/another-session` },
            context
        );

        expect(result.success).toBe(true);
    });
});
