---
source: src/modules/webhooks/alerts.yaml
source_sha256: d0a8caabb8840c04a1f8de2856cc45d52dc61a8ab5d8d2d78faf6644bcb7722e
context_sha256: 57d102d27e0c2b3df9d495c990357503038fe2b3ccb20c4fee0c43519c5434a5
generated_at: 2026-12-14T12:32:55.812884+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/alerts.yaml

## Purpose
Defines the Prometheus alert rules for the webhooks module. `npm run regenerate` joins the `groups` in this file into the root's generated Prometheus alert-rules file. The file holds rules only. The header and any other group belong to the root.

## Key elements
- **Group `webhooks.rules`**: the only group, with two alerts.
- **`WebhookDeliveriesFailingEverywhere`** (severity `critical`, `for: 0m`):
  - Fires when `webhook_delivery_attempts_total{outcome="success"}` summed over 30m is 0 and `outcome="failure"` summed over 30m is above 10.
  - Each side is summed to a single value before the `and`, because `outcome` differs between the two series and a direct `and` never matched.
  - `or vector(0)` handles a success series that never existed.
  - It signals a platform-side outage (egress, DNS, signing). A single subscriber's bad endpoint is meant to stay quiet.
- **`WebhookRetriesStalled`** (severity `warning`, `for: 15m`):
  - Fires when `webhook_deliveries_overdue > 0` for 15 minutes.
  - It indicates the `sweep:webhook-retries` cron (every minute) has stopped moving `pending` rows back onto the queue once `nextAttemptAt` arrives.

## Relationships
- `alerts.test.yaml` sits beside this file and is its test counterpart for these rules.
- `rules.yaml` and `module.yaml` are sibling module files in the same directory. This file doesn't reference them directly.
- The comments also mention the `QueueJobsParked` alert, which never fires for this queue.

## Notes
- Failed deliveries reschedule on their own row and the sweep republishes them. They never park, so `QueueJobsParked` never fires for this queue, and `WebhookDeliveriesFailingEverywhere` is the alert that surfaces this failure.
- This file is an input to `npm run regenerate`. Edit it here rather than the generated output, and re-run the command afterwards.
