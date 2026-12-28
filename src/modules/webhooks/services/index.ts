/**
 * @module
 * This module's `services/`, split by what the operations DO: `subscriptions.ts` and
 * `deliveries.ts` are the admin surface's two resources, `attempt.ts` is the delivery core both
 * `deliveries.ts`'s replay and the queued worker share, `sweep.ts` is the retry sweep
 * `sweep:webhook-retries` runs, and `publish.ts` is the domain-event fan-out.
 */

import * as subscriptions from './subscriptions';
import * as deliveries from './deliveries';
import { subscribeToWebhookEvents } from './publish';
import { sendDueWebhookDeliveries, sweepDueWebhookDeliveries } from './sweep';
import { reencryptWebhookSecrets } from './reencrypt';
import { processDeliveryJob } from './attempt';
import { listWebhookEventCatalog, registerWebhookCatalog } from './catalog';

export type { WebhookEventCatalogEntry } from '@types';
export type { SubscriptionWithMintedSecrets, SubscriptionListFilters } from './subscriptions';
export type { DeliveryListFilters } from './deliveries';

/**
 * The services barrel — controllers call through this, never the bare functions. The one exception
 * is the secret reading: `readSecret` checks neither the permission nor the code, which both sit on
 * its route, so it is not published here.
 */
export const webhooksService = {
    listSubscriptions: subscriptions.list,
    createSubscription: subscriptions.create,
    getSubscription: subscriptions.getById,
    updateSubscription: subscriptions.update,
    enableSubscription: subscriptions.enable,
    disableSubscription: subscriptions.disable,
    createSubscriptionSecret: subscriptions.createSecret,
    removeSubscriptionSecret: subscriptions.removeSecret,
    removeSubscription: subscriptions.remove,
    forgetOwner: subscriptions.forgetOwner,
    listDeliveries: deliveries.list,
    getDelivery: deliveries.get,
    replayDelivery: deliveries.replay,
    subscribeToWebhookEvents,
    sweepDueWebhookDeliveries,
    sendDueWebhookDeliveries,
    reencryptWebhookSecrets,
    processDeliveryJob,
    listWebhookEventCatalog,
    registerWebhookCatalog
};
