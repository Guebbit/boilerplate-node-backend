---
source: src/modules/webhooks/metrics.ts
source_sha256: a77b282c4b8c9d6a7c02905ff9dfa6ae69f236bfe398b68676789b51125f6887
context_sha256: 4f81b6284a686181d1e87516c5bee2678cda9748dc8eb1babdca97cd928c46e8
generated_at: 2026-12-14T12:37:02.376612+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/metrics.ts

## Purpose
Defines the webhooks module's domain Prometheus metrics and registers them on the shared `metricsRegistry`, so a single `/metrics` scrape includes them alongside the HTTP metrics. They exist to back two fleet-wide alerts, `WebhookDeliveriesFailingEverywhere` and `WebhookRetriesStalled`. Those alerts signal an outage on our side, as opposed to the per-subscription auto-disable event.

## Key elements
- `webhookDeliveryAttemptsTotal` — exported `Counter` (`webhook_delivery_attempts_total`) with an `outcome` label (success / failure). The success/failure ratio is what the failing-everywhere alert uses: zero successes while failures continue.
- `webhookSubscriptionsAutoDisabledTotal` — exported, unlabelled `Counter` (`webhook_subscriptions_auto_disabled_total`). It counts subscriptions auto-disabled for sustained failure (`domain#shouldAutoDisable`).
- `_webhookDeliveriesOverdue` — non-exported `Gauge` (`webhook_deliveries_overdue`). Its `collect()` hook runs at scrape time and sets the gauge to the count of `pending` deliveries whose `nextAttemptAt` is more than `OVERDUE_THRESHOLD_MS` in the past.
- `OVERDUE_THRESHOLD_MS` — private constant, 10 × `MINUTE_MS`.

## Relationships
- `src/infrastructure/observability/metrics-registry.ts` supplies `metricsRegistry`, where all three metrics are registered.
- `src/modules/webhooks/repository.ts` supplies `webhookDeliveryRepository`, whose `count` is queried by the overdue gauge's `collect`.
- `src/domain-primitives/time.ts` supplies `MINUTE_MS` for the overdue threshold.
- `src/modules/webhooks/services/attempt.ts` and the integration tests (`src/modules/webhooks/tests/integration/delivery.test.ts`, `src/modules/webhooks/tests/integration/sweep.test.ts`) are graph neighbors. This file does not import them. The counters are exported so callers can increment them.

## Notes
- The overdue gauge hits the database on every scrape through `webhookDeliveryRepository.count`. A slow or failing repository therefore affects `/metrics`.
- A nonzero, growing overdue value for 15 minutes is the `WebhookRetriesStalled` condition. It indicates the retry sweep itself has stopped, not that individual deliveries are retrying on schedule.
- The "10 minutes" in the gauge's help text is hard-coded separately from `OVERDUE_THRESHOLD_MS`, so the two must be kept in sync.
- The file's doc comment refers to the account module's metrics file for why module metrics live in the module rather than in `infrastructure`, and to the webhooks module doc's "the delivery path" section.
