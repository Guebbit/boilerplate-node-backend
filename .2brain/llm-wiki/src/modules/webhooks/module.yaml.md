---
source: src/modules/webhooks/module.yaml
source_sha256: 0cc70d29795c6faee10572e740a8f2617f157727a04d670d0830be99d7e74ee6
context_sha256: 1d34a7960259d7326f254b886d5effb7317b905c6304d2ef50a22bd7b353b81c
generated_at: 2026-12-14T12:37:44.269317+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/module.yaml

## Purpose
Module manifest for the webhooks module, which handles outbound event delivery to a subscriber's own URL. It declares module metadata and the scheduled background job that retries webhook deliveries.

## Key elements
- `summary`: "Outbound event delivery to a subscriber's own URL."
- `subdomain: generic` and `tags: [tier:core]`: classification of the module.
- `dependsOn: []`: no declared dependencies on other modules.
- `jobs.sweepWebhookRetries`: the only job.
  - `name`: `sweep:webhook-retries`
  - `schedule`: `'* * * * *'` (every minute). The comment says the sweep interval is the retry granularity.
  - `staleAfter: none`: no staleness threshold is set for this job.
  - `summary`: re-enqueues a webhook delivery whose `nextAttemptAt` has come. It is described as the other half of the delayed-retry story.

## Relationships
- `alerts.yaml`: the `staleAfter: none` comment says the `WebhookRetriesStalled` alert watches this sweep directly. That alert is presumably defined in the neighboring `alerts.yaml`, but this file doesn't show it.
- `module.ts` and `asyncapi.internal.yaml`: sibling files in the same module directory. Nothing in this file's content references them directly.

## Notes
- Because the schedule is once per minute, a retry can fire up to about a minute after its `nextAttemptAt`.
- Staleness monitoring is deliberately delegated to the dedicated `WebhookRetriesStalled` alert, not to a `staleAfter` threshold here.
