---
source: src/modules/webhooks/alerts.yaml
source_sha256: d0a8caabb8840c04a1f8de2856cc45d52dc61a8ab5d8d2d78faf6644bcb7722e
context_sha256: 83dd49c0afce8b7bc41cb125121f4ad0ad773d521345098d3a6af1ef3288f8c4
generated_at: 2026-12-29T06:37:55.634144+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/alerts.yaml

## Purpose
Defines the Prometheus alert rules for the webhooks module. `npm run regenerate` joins this file into `docker/observability/prometheus.alert-rules.yaml`. It holds rules only. The header and any other groups belong to the root file.

## Key elements
- **Group `webhooks.rules`**: the only group in the file.
- **`WebhookDeliveriesFailingEverywhere`** (severity `critical`, `for: 0m`):
  - Fires when `webhook_delivery_attempts_total` has no `outcome="success"` increase over 30m and more than 10 `outcome="failure"` increases over the same window.
  - Each side is `sum(...)`-ed to a single value first, because `outcome` differs between the two series and an `and` on the raw series never matched.
  - `or vector(0)` covers a success series that has never existed.
  - It indicates a platform-side failure (egress, DNS, signing), not one subscriber's endpoint.
- **`WebhookRetriesStalled`** (severity `warning`, `for: 15m`):
  - Fires when `webhook_deliveries_overdue > 0` for 15 minutes.
  - It suggests the `sweep:webhook-retries` cron, which runs every minute, has stopped running.

## Relationships
- `alerts.test.yaml` is the companion test file for these rules. Its contents aren't shown here.
- `rules.yaml` sits alongside this file in the module. Its contents aren't shown here.
- The comments reference `metrics.ts` as the source of `webhook_deliveries_overdue`. They also point to `docs/modules/webhooks.md` for why a single subscriber's endpoint failing stays quiet by design.

## Notes
- A failed delivery never parks. It reschedules on its own row and the sweep republishes it. `QueueJobsParked` therefore never fires for this queue, which is why `WebhookDeliveriesFailingEverywhere` exists.
- Per-endpoint failures are deliberately not alerted on.
- The `> 10` failure threshold and the `or vector(0)` fallback keep the fleet-wide alert from firing on near-zero traffic. The comments only explain `or vector(0)`, not the threshold's rationale.
