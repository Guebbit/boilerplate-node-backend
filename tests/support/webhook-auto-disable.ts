/**
 * @module
 * The state the webhook retry sweep needs to auto-disable a subscription: a streak one failed
 * chain short of the limit, and a pending delivery on its last attempt. Shared by the two halves
 * of the retry-job test, the core half (the subscription is disabled) and the shop half (staff
 * are told).
 */

import { TEST_TENANT_ID } from '@tests/callers';
import {
    webhookDeliveryRepository,
    webhookSubscriptionRepository
} from '@modules/webhooks/repository';
import { mintRingSecret } from '@modules/webhooks/secrets';
import {
    WEBHOOK_MAX_ATTEMPTS,
    WEBHOOK_MAX_CONSECUTIVE_FAILURES,
    WEBHOOK_MIN_FAILING_MS
} from '@modules/webhooks/domain';

/**
 * Creates a subscription one failed chain short of auto-disable, with a delivery on its last
 * attempt, so the next failed send exhausts the chain.
 * @returns the id of the subscription the sweep is about to disable
 */
export const armAutoDisable = async (): Promise<string> => {
    const { entry } = mintRingSecret();
    const subscription = await webhookSubscriptionRepository.create({
        tenant: TEST_TENANT_ID,
        url: 'https://example.invalid/hook',
        eventTypes: ['*'],
        consecutiveFailures: WEBHOOK_MAX_CONSECUTIVE_FAILURES - 1,
        // The streak is already old enough.
        failingSince: new Date(Date.now() - (WEBHOOK_MIN_FAILING_MS + 60_000)),
        secrets: [entry]
    });
    await webhookDeliveryRepository.create({
        tenant: TEST_TENANT_ID,
        subscriptionId: subscription._id,
        eventId: 'evt_last',
        eventType: 'order.paid',
        payload: { orderId: 'order_1' },
        attempt: WEBHOOK_MAX_ATTEMPTS,
        status: 'pending',
        nextAttemptAt: new Date(Date.now() - 1000)
    });
    return String(subscription._id);
};
