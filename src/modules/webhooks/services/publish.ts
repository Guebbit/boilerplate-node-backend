/**
 * @module
 * The domain-event subscriber: reacts to every domain event a registered module's manifest names
 * a {@link PublicEventTarget} for (`kernel/registry.ts`'s `resolvePublicEvents`) — no import from
 * `webhooks` into a publishing module, the reverse edge is a domain event — matches each projected
 * public event against every enabled subscription's filter, and fans out: one delivery row plus
 * one queue message per match. `subscribeToWebhookEvents` runs once, from `../module.ts`'s
 * `onRegistered` hook, once every module's `publicEvents` is known.
 *
 * The queue publish is fire-and-forget on purpose: when it fails, the row it already wrote stays
 * `pending` and `sweep:webhook-retries` picks it up (`./sweep.ts`) — never lost, at worst delayed
 * to the sweep interval.
 *
 * @see docs/modules/webhooks.md#its-neighbourhood
 */

import { randomUUID } from 'node:crypto';
import { onDomainEvent, type DomainEventMeta, type DomainEventName } from '@kernel/events';
import type { PublicEventProjection, PublicEventTarget } from '@kernel/registry';
import { logger } from '@infrastructure/adapters/logger';
import { isDuplicateKey } from '@infrastructure/persistence/mongo-errors';
import { webhookSubscriptionRepository, webhookDeliveryRepository } from '../repository';
import { matchesEventFilter } from '../domain';
import type { WebhookDeliveryDocument, WebhookSubscriptionDocument } from '../model';
import { enqueueDeliveryAttempt } from './enqueue';

/**
 * Create the delivery row for one matching subscription. `attempt` always starts at 1.
 *
 * Idempotent on `(subscriptionId, eventId)`: the outbox relay is at-least-once, so the same event
 * can arrive twice, and the unique index turns the second arrival into `null` — "this
 * subscription already has its row" — instead of a duplicate delivery.
 *
 * `subjectId` is the record the event is ordered by; a plain emit has none, so the key is left out.
 */
const createDeliveryRow = (
    subscription: WebhookSubscriptionDocument,
    event: PublicEventProjection,
    eventId: string,
    subjectId?: string
): Promise<WebhookDeliveryDocument | null> =>
    webhookDeliveryRepository
        .create({
            tenant: subscription.tenant,
            subscriptionId: subscription._id,
            eventId,
            eventType: event.eventType,
            ...(subjectId ? { subjectId } : {}),
            payload: event.data,
            attempt: 1,
            status: 'pending',
            nextAttemptAt: new Date()
        })
        .catch((error: unknown) => {
            if (isDuplicateKey(error)) return null;
            throw error;
        });

/**
 * Write the delivery row and enqueue its first attempt, for one matching subscription.
 *
 * Rejects on failure: the caller decides what a failed subscription means. A row that already
 * existed is not a failure and enqueues nothing — its first attempt was enqueued (or is waiting
 * for the retry sweep) by whoever created it.
 */
const deliverToOne = (
    subscription: WebhookSubscriptionDocument,
    event: PublicEventProjection,
    eventId: string,
    subjectId?: string
): Promise<void> =>
    createDeliveryRow(subscription, event, eventId, subjectId).then((delivery) =>
        delivery ? enqueueDeliveryAttempt(delivery).then(() => undefined) : undefined
    );

/**
 * Match `event` against every enabled subscription and fan out, sharing ONE `eventId` across every
 * match — the id a consumer dedupes `webhook-id` on, per Standard Webhooks, across both retries of
 * one delivery and the several subscriptions one event fans out to.
 *
 * `eventId` is the outbox row's id when the event came through the outbox, so a redelivered event
 * keeps its id and `createDeliveryRow` recognises it; a plain in-process emit has none and gets a
 * fresh one. `aggregateId` is stored on every row as its `subjectId`, so the log can open the record.
 *
 * Every matching subscription is attempted even when one fails (`allSettled`), each failure is
 * logged with its subscription and reason, and the failures are then thrown together: the event
 * bus reports `false` and the outbox retries, while the subscriptions that already have their row
 * are skipped on that retry.
 */
const fanOut = (
    event: PublicEventProjection,
    { eventId = randomUUID(), aggregateId }: DomainEventMeta
): Promise<void> =>
    webhookSubscriptionRepository.findEnabled().then((subscriptions) => {
        const matches = subscriptions.filter((subscription) =>
            matchesEventFilter(event.eventType, subscription.eventTypes)
        );
        return Promise.allSettled(
            matches.map((subscription) =>
                deliverToOne(subscription, event, eventId, aggregateId).catch((error: unknown) => {
                    // Stryker disable next-line all
                    logger.error({
                        message: 'webhooks: failed to fan out to a subscription',
                        subscriptionId: String(subscription._id),
                        eventId,
                        error
                    });
                    throw error;
                })
            )
        ).then((outcomes) => {
            const failures = outcomes.filter((outcome) => outcome.status === 'rejected');
            if (failures.length === 0) return;
            throw new Error(
                `webhooks: ${String(failures.length)} of ${String(matches.length)} fan-out(s) failed`
            );
        });
    });

/**
 * One domain-event listener for one {@link PublicEventTarget}: project the payload, and fan out
 * only when the projection actually names a public event — `target.toPublicEvent` answers
 * `undefined` for a payload that isn't one, such as a status change outside the transitions its
 * module publishes.
 *
 * Two casts, both narrowing something the compiler genuinely cannot see, not laundering `any`:
 * `domainEventName` is a real `DomainEventName` because it came off a module's own manifest at
 * boot (`kernel/registry.ts`'s `resolvePublicEvents`), just not a compile-time literal; `target`'s
 * `toPublicEvent` is stored as `(payload: never) => …` because ONE lookup holds every module's
 * target, so it is cast back to a callable taking whatever `onDomainEvent` actually hands this
 * listener — the same trick `kernel/events.ts`'s own `handler as DomainEventHandler<TEventName>`
 * plays, the other direction.
 */
const subscribeToTarget = (domainEventName: string, target: PublicEventTarget): void => {
    const toPublicEvent = target.toPublicEvent as (
        payload: unknown
    ) => PublicEventProjection | undefined;

    // The registry is keyed by plain strings; an event name no module emits simply never fires.
    onDomainEvent(domainEventName as DomainEventName, (payload, meta) => {
        const publicEvent = toPublicEvent(payload);
        return publicEvent ? fanOut(publicEvent, meta) : undefined;
    });
};

/**
 * Registers one domain-event listener per {@link PublicEventTarget} every enabled module declared
 * — no import from `webhooks` into a publishing module to know which events exist, only the
 * lookup `../module.ts`'s `onRegistered` hook already resolved.
 *
 * @param publicEvents - every registered module's domain-event → public-event mapping, keyed by
 *   domain event name (`kernel/registry.ts`'s `resolvePublicEvents`)
 */
export const subscribeToWebhookEvents = (
    publicEvents: Readonly<Record<string, PublicEventTarget | undefined>>
): void => {
    for (const [domainEventName, target] of Object.entries(publicEvents))
        if (target) subscribeToTarget(domainEventName, target);
};
