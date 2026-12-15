---
source: src/modules/webhooks/services/attempt.ts
generated_at: 2026-12-14T12:39:55.391292+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/services/attempt.ts

## Purpose
Implements the core webhook delivery attempt: SSRF-checked signing and POSTing (via `../transport/webhook-delivery`), then recording the outcome on the delivery row and the subscription's failure streak. It is shared by the queued job path (`processDeliveryJob`) and a synchronous admin replay, so both paths record outcomes the same way.

## Key elements
- `attemptDelivery(delivery, subscription)` (exported): takes an already-claimed delivery (`leaseToken` set) and a caller-supplied subscription.
  - It finalizes the delivery as undeliverable if the subscription is disabled, the event type no longer matches the subscription's filter, or no active secret exists.
  - Otherwise it calls `deliverWebhook` with a Standard Webhooks style payload: `type`, `timestamp` (the delivery's `createdAt`, so it is identical across retries), and `data`.
  - It then routes to `recordSuccess` or `recordFailure`.
  - It returns the updated row, or `null` if the lease was lost mid-attempt.
- `processDeliveryJob` (exported): handles a `worker.webhook.deliver` job. It claims the row, loads the subscription, and attempts delivery. It acks (`true`) once the row is settled, or when a sibling already claimed or resolved it. Thrown writes are left to reject so the queue requeues them. Its body is cut off in the source I was given, so the details are not documented here.
- `deliverIfPossible`: calls `attemptDelivery`, or finalizes as "Subscription no longer exists" when the subscription is null.
- `finalizeUndeliverable`: a terminal `exhausted` outcome with no attempt made. It clears the response code, duration, and next attempt time.
- `recordSuccess`: increments the success metric, marks the row `succeeded`, and resets the subscription's failure streak.
- `recordFailure`: increments the failure metric. If the backoff ladder has another slot (`nextAttemptAt`), it sets the row back to `pending` with `attempt + 1` and the retry time, with no subscription write. Otherwise it calls `recordExhaustion`.
- `recordExhaustion`: marks the row `exhausted` and records a failure on the subscription. If `shouldAutoDisable(consecutiveFailures, failingSince)` is true, it disables the subscription, increments the auto-disabled metric, and announces it.
- `announceAutoDisable`: does nothing if `disable` found nothing to disable. Otherwise it writes a system-actor audit entry and emits `WEBHOOK_SUBSCRIPTION_AUTO_DISABLED`.
- `requireLeaseToken`: narrows the optional `leaseToken` to a `string`, and throws if it is missing.

## Relationships
- `../repository`: `webhookDeliveryRepository` is where outcomes are written, and writes apply only while the lease token still matches. `webhookSubscriptionRepository` provides `recordOutcome` and `disable`. Rows come from `claimPending` or `claimForReplay`.
- `../domain` (`backoff.ts`, `event-filter.ts`): `nextAttemptAt`, `shouldAutoDisable`, and `matchesEventFilter`.
- `../secrets`: `activeRingSecrets` selects the secrets used for signing.
- `../metrics`: `webhookDeliveryAttemptsTotal` and `webhookSubscriptionsAutoDisabledTotal`.
- `../events` and `@kernel/events`: `WEBHOOK_SUBSCRIPTION_AUTO_DISABLED` is emitted through `emitDomainEvent`, with `DEPLOYMENT_TENANT_ID` from `@kernel/access/tenant`.
- `../audit`, `@infrastructure/observability/audit`, and `@kernel/permissions`: `recordAudit` is called with `systemCallerContext('WebhookSubscription')` and a system auto-disabled action from the webhooks audit actions.
- `../model`: the `WebhookDeliveryDocument` and `WebhookSubscriptionDocument` types.
- `./deliveries.ts` and `./index.ts`: the file's docs name `replay` in `./deliveries.ts` as a caller of `attemptDelivery`.

## Notes
- `attemptDelivery` expects an already-claimed row. Passing an unclaimed one makes `requireLeaseToken` throw.
- A `null` return means the lease was lost. The source calls this very rare, but possible under a serious stall.
- A single failed attempt does not touch the subscription. Only an exhausted retry chain counts toward the failure streak and possible auto-disable.
- The audit entry is written before the domain event. The source treats the audit trail as the record and the event as a courtesy to subscribers.
- The source says auto-disable does not replace the operator-facing `QueueJobsParked` alert, which is Alertmanager's job.
- The audit call in `announceAutoDisable` is not awaited or chained.
