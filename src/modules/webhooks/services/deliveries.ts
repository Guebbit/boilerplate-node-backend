/**
 * @module
 * The delivery log's two reads-and-a-write: `list` (paged, filterable by subscription/status) and
 * `replay` (re-send one, synchronously, against the subscription's current url and ring).
 */

import { t } from '@infrastructure/i18n';
import {
    generateReject,
    generateSuccess,
    type ResponseSuccess,
    type ResponseReject
} from '@infrastructure/http/response';
import { recordAudit } from '@infrastructure/observability/audit';
import type { TenantCallerContext } from '@types';
import type { PaginatedResult } from '@infrastructure/persistence/create-repository';
import {
    webhookDeliveryRepository,
    webhookSubscriptionRepository,
    WEBHOOK_DELIVERY_SORT
} from '../repository';
import type { WebhookDelivery } from '@types';
import { attemptDelivery } from './attempt';
import { rejectEventReadRequired } from './read-refusal';
import { unreadableEventTypes } from './catalog';
import { deliveryActions, standingOn } from './actions';
import { presentWebhookDelivery } from '../presenters';
import { webhooksAuditActions } from '../audit';
import { ERROR_CODES } from '@api/error-codes';

/** What `GET /webhooks/deliveries` accepts, mirroring the query parameters `openapi.yaml` declares. */
export interface DeliveryListFilters {
    subscriptionId?: string;
    status?: string;
    page?: unknown;
    pageSize?: unknown;
}

/**
 * A delivery row's subscription id as a string. A lean row carries the stored ObjectId although
 * the wire type says string, so the conversion is real, not decoration.
 */
const subscriptionIdOf = (row: { subscriptionId: unknown }): string => String(row.subscriptionId);

/**
 * List this tenant's delivery log, newest first.
 *
 * `filters.subscriptionId`/`status` are remapped to the repository's own filter-bag keys
 * (`subscription`/`status`, see `../repository.ts`'s `deliveryBase` search spec) here rather than
 * in the repository, so the wire's query-parameter name and the collection's own field name may
 * diverge without either the contract or the repository knowing about the other.
 */
export const list = (
    context: TenantCallerContext,
    filters: DeliveryListFilters
): Promise<PaginatedResult<WebhookDelivery>> =>
    webhookDeliveryRepository
        .search(
            {
                subscription: filters.subscriptionId,
                status: filters.status,
                page: filters.page,
                pageSize: filters.pageSize
            },
            { tenant: context.caller.tenantId },
            WEBHOOK_DELIVERY_SORT
        )
        .then(({ items, meta }) => {
            const standing = standingOn(context.caller);
            // Two reads for the page: which of its subscriptions are switched on, and the subject of
            // each row whose event the caller may read.
            return Promise.all([
                webhookSubscriptionRepository.findEnabledIdsAmong([
                    ...new Set(items.map((row) => subscriptionIdOf(row)))
                ]),
                webhookDeliveryRepository.subjectIdsOf(
                    items.filter((row) => standing.reads([row.eventType])).map((row) => row.id)
                )
            ]).then(([enabled, subjects]) => ({
                items: items.map((row) => {
                    const subjectId = subjects.get(row.id);
                    return {
                        ...row,
                        ...(subjectId ? { subjectId } : {}),
                        actions: deliveryActions(
                            enabled.has(subscriptionIdOf(row)),
                            row.eventType,
                            standing
                        )
                    };
                }),
                meta
            }));
        });

/**
 * One delivery of this tenant's log, shaped like a list row. Another tenant's delivery and an
 * unknown id are the same 404.
 *
 * @param id - the delivery
 * @param context - the caller, whose tenant narrows the lookup and whose keys shape `actions`
 */
export const get = (
    id: string,
    context: TenantCallerContext
): Promise<ResponseSuccess<WebhookDelivery> | ResponseReject> =>
    webhookDeliveryRepository.findByIdInTenant(id, context.caller.tenantId).then((delivery) => {
        if (!delivery) return generateReject(404, [t('generic.error-item-gone')]);

        return webhookSubscriptionRepository
            .findEnabledIdsAmong([subscriptionIdOf(delivery)])
            .then((enabled) => {
                const standing = standingOn(context.caller);
                return generateSuccess(
                    presentWebhookDelivery(
                        delivery,
                        deliveryActions(
                            enabled.has(subscriptionIdOf(delivery)),
                            delivery.eventType,
                            standing
                        ),
                        standing.reads([delivery.eventType])
                    )
                );
            });
    });

/** The 409 both "somebody else holds the lease" cases below answer with. */
const rejectInProgress = (): ResponseReject =>
    generateReject(409, [
        {
            code: ERROR_CODES.WEBHOOK_DELIVERY_IN_PROGRESS,
            message: t('webhooks.delivery-in-progress')
        }
    ]);

/**
 * Re-send one delivery: signs and POSTs again, synchronously, against the subscription's CURRENT
 * url and secret ring — never the ones this row was originally attempted with. Updates the same
 * row in place, sharing {@link attemptDelivery}'s own bookkeeping with the queued path rather than
 * bumping `attempt` here first: a replay is counted exactly like a real attempt at whatever ordinal
 * the row already holds — one step forward on a failure with backoff tiers left, unchanged on
 * success or exhaustion. A caller-side bump on top of that would double-count the one real HTTP
 * attempt this makes.
 *
 * Looks up the subscription BEFORE claiming (`repository.ts#claimForReplay`): a 404 must never
 * claim the row first — a claim that then answers 404 leaves the row `in_flight` under a 60s
 * lease with nobody left to finish it, until the sweep's stranded-lease read finally reclaims it
 * as `exhausted`. Once the subscription is confirmed to exist, claiming takes the same lease a
 * queued attempt would — without it, replaying a delivery a live worker is mid-attempt on would
 * double-send.
 *
 * @returns a 404 outside this tenant's log, or when the subscription itself no longer exists; a
 *   403 `WEBHOOK_EVENT_READ_REQUIRED` for a caller who may not read the delivery's event; a 409
 *   `WEBHOOK_SUBSCRIPTION_DISABLED` while the subscription is switched off; a 409
 *   `WEBHOOK_DELIVERY_IN_PROGRESS` when a live worker (or another replay) holds the row's lease
 */
export const replay = async (
    id: string,
    context: TenantCallerContext
): Promise<ResponseSuccess<WebhookDelivery> | ResponseReject> => {
    const delivery = await webhookDeliveryRepository.findByIdInTenant(id, context.caller.tenantId);
    if (!delivery) return generateReject(404, [t('generic.error-item-gone')]);
    /**
     * A replay re-sends the stored payload to the subscription's CURRENT url: only a caller who
     * may read this event may do it, or a narrowed-then-redirected stream would leak it.
     */
    const unreadable = unreadableEventTypes([delivery.eventType], context.caller);
    if (unreadable.length > 0) return rejectEventReadRequired(unreadable);

    const subscription = await webhookSubscriptionRepository.findById(
        String(delivery.subscriptionId)
    );
    if (!subscription) return generateReject(404, [t('webhooks.subscription-not-found')]);
    // Before the claim, for the same reason as the 404 above: a refusal must leave the row alone.
    if (subscription.disabledAt)
        return generateReject(409, [
            {
                code: ERROR_CODES.WEBHOOK_SUBSCRIPTION_DISABLED,
                message: t('webhooks.subscription-disabled')
            }
        ]);

    const claimed = await webhookDeliveryRepository.claimForReplay(id);
    if (!claimed) return rejectInProgress();

    const updated = await attemptDelivery(claimed, subscription);
    if (!updated) return rejectInProgress();

    recordAudit(context, {
        action: webhooksAuditActions.ADMIN_WEBHOOK_DELIVERY_REPLAYED,
        outcome: 'success',
        targetType: 'webhook_delivery',
        targetId: id
    });
    /**
     * Read again rather than assumed: a failed replay that exhausts the chain can trip the
     * auto-disable guard, and the row's `actions.replay` must say so.
     */
    const enabled = await webhookSubscriptionRepository.findEnabledIdsAmong([
        String(updated.subscriptionId)
    ]);
    return generateSuccess(
        presentWebhookDelivery(
            updated,
            deliveryActions(
                enabled.has(String(updated.subscriptionId)),
                updated.eventType,
                standingOn(context.caller)
            ),
            // Replay refused a caller who may not read this event above.
            true
        )
    );
};
