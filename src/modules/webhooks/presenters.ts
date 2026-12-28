/**
 * @module
 * The two places this module's documents become wire shapes — one per resource, since webhooks
 * serves both a subscription and its delivery log. The `create` and `secrets` controllers layer a
 * plaintext secret on top of {@link presentWebhookSubscription}; every other subscription read and
 * the delivery reads answer with these alone, and the secret reading answers no subscription.
 */

import type {
    WebhookSubscription,
    WebhookSubscriptionActions,
    WebhookDelivery,
    WebhookDeliveryActions
} from '@types';
import { carryVersion } from '@infrastructure/persistence/versioning';
import type { StoredWebhookSubscription } from './repository';
import type { WebhookSubscriptionDocument, WebhookDeliveryDocument } from './model';

/**
 * `.toJSON()` applies the model's transform (`_id` → `id`, the ring collapsed to `secretIds`, the
 * derived `enabled`); the document is typed as stored, not as the wire shape. The caller's
 * `actions` arrive finished, from `services/actions.ts`.
 *
 * @param document - the stored subscription
 * @param actions - what this caller may do to it
 */
export const presentWebhookSubscription = (
    document: WebhookSubscriptionDocument,
    actions: WebhookSubscriptionActions
): WebhookSubscription =>
    carryVersion(document, {
        /**
         * The schema's `toJSON` transform produces the stored shape `StoredWebhookSubscription`
         * names; Mongoose types it as a generic object.
         * `toJSON` leaves no date or id object (`serialize.ts`); the contract tests check the rest.
         */
        ...(document.toJSON() as StoredWebhookSubscription),
        actions
    });

/**
 * `.toJSON()` applies the model's `_id` → `id` transform; the document is typed as stored, not as
 * the wire shape `WebhookDelivery` promises. The caller's `actions` arrive finished.
 * `toJSON` leaves no date or id object (`serialize.ts`); the contract tests check the rest.
 *
 * @param document - the stored delivery
 * @param actions - what this caller may do to it
 * @param readsEvent - whether the caller may read the delivery's event, which gates `subjectId`
 */
export const presentWebhookDelivery = (
    document: WebhookDeliveryDocument,
    actions: WebhookDeliveryActions,
    readsEvent: boolean
): WebhookDelivery => ({
    ...(document.toJSON() as Omit<WebhookDelivery, 'actions'>),
    ...(readsEvent && document.subjectId ? { subjectId: document.subjectId } : {}),
    actions
});
