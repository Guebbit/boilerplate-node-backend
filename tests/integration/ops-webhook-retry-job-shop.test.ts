/**
 * @module
 * The webhook retry sweep driven the way `npm run job` drives it: when its inline send
 * auto-disables a subscription, the staff are told. Its own file because the notice is the
 * notifications module's, and a tier without the shop carries no test that imports a shop module. The
 * disable itself is `ops-webhook-retry-job.test.ts`.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { asRole } from '@tests/callers';
import { armAutoDisable } from '@tests/webhook-auto-disable';
import { createUser } from '@modules/users/tests/factories';
import { notificationsService } from '@modules/notifications/services';
import { webhooksJobs } from '@modules/webhooks/jobs';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { callerInScope } from '@kernel/permissions';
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
    it('tells the staff when its inline send auto-disables a subscription', async () => {
        const [job] = webhooksJobs;
        const manager = await createUser(
            {
                email: 'manager@example.com',
                username: 'manager',
                authenticatorEnabledAt: new Date()
            },
            'manager'
        );
        await armAutoDisable();

        await prepareJob();
        await runJobWork(job);

        const { items } = await notificationsService.listVisible(
            callerInScope(
                { ...asRole('manager', manager.id), tenantId: DEPLOYMENT_TENANT_ID },
                'tenant'
            )
        );
        expect(items.map((item) => item.code)).toContain('notifications.staff.webhook-disabled');
    });
});
