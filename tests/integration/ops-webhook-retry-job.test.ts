/**
 * @module
 * The webhook retry sweep driven the way `npm run job` drives it: nothing registered by the
 * test, only what `prepareJob` installs and `runJobWork` settles. With no broker the sweep sends
 * inline and auto-disables a subscription whose chain is exhausted. Who is told about it is
 * `tests/integration/ops-webhook-retry-job-shop.test.ts`.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { armAutoDisable } from '@tests/webhook-auto-disable';
import { webhooksJobs } from '@modules/webhooks/jobs';
import { webhookSubscriptionRepository } from '@modules/webhooks/repository';
import { resetDomainEvents } from '@kernel/events';
import { prepareJob, runJobWork } from '../../scripts/ops/prepare-job';

// No broker: the sweep sends the row itself. The subscriber's endpoint always fails.
jest.mock('@infrastructure/adapters/queue', () => ({
    ...jest.requireActual('@infrastructure/adapters/queue'),
    publishToQueue: jest.fn().mockResolvedValue(false)
}));
jest.mock('@modules/webhooks/transport/webhook-delivery', () => ({
    ...jest.requireActual('@modules/webhooks/transport/webhook-delivery'),
    deliverWebhook: jest
        .fn()
        .mockResolvedValue({ success: false, durationMs: 5, error: 'HTTP 500' })
}));

setupTestDb();

// Reset the listeners so only the runner's own preparation can wire them.
beforeEach(() => resetDomainEvents());

afterEach(() => resetDomainEvents());

describe('the webhook retry sweep run through the job runner', () => {
    it('auto-disables a subscription whose last chain failed', async () => {
        const [job] = webhooksJobs;
        const subscriptionId = await armAutoDisable();

        await prepareJob();
        await runJobWork(job);

        const subscription = await webhookSubscriptionRepository.findById(subscriptionId);
        expect(subscription?.autoDisabledAt).toBeInstanceOf(Date);
    });
});
