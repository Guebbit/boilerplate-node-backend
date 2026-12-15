---
source: src/modules/webhooks/alerts.test.yaml
source_sha256: 3f9c64283c563bf1a1685893edcc2d3dcb436a64105bac402e70781522c2e163
context_sha256: cb29bbdf6ac1a299a9bb9627f2aca3affdf450e9b88c38a831e71f9661cee451
generated_at: 2026-12-14T12:32:45.521849+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/alerts.test.yaml

## Purpose
Promtool-style unit test cases for the alert rules defined in `src/modules/webhooks/alerts.yaml`. The file holds cases only. It is joined into a generated root test file by `npm run regenerate`, and the root file supplies `rule_files` and the interval.

## Key elements
All three cases use a `1m` interval and a top-level `tests:` list.

- **`WebhookDeliveriesFailingEverywhere` fires.** Only `webhook_delivery_attempts_total{outcome="failure"}` is fed (`0+5x40`). At 35m, one `critical` alert is expected. Its summary is "Every webhook delivery attempt is failing". Its description blames a platform-side outage (egress, DNS, signing) rather than one endpoint.
- **`WebhookDeliveriesFailingEverywhere` stays silent.** Matching `failure` and `success` series (both `0+5x40`) are fed. At 35m, `exp_alerts` is empty.
- **`WebhookRetriesStalled` fires.** `webhook_deliveries_overdue` is held at `3x30`. At 20m, one `warning` alert is expected. Its summary is "Webhook retries are not being swept". Its description says the retry sweep cron may not be running.
- A trailing comment notes a frequent sweep that declares 1800 should be quiet inside 30 minutes and stale past it, and that the nightly rule leaves it alone. No test case follows the comment.

## Relationships
- Tests the rules in `src/modules/webhooks/alerts.yaml`. The alert names, labels and annotations here must match that file.

## Notes
- Edit this file, not the generated root test file, because regeneration overwrites the root.
- The `\u2014` escapes in the descriptions are em dashes. Annotation text must match the rule's text exactly.
- The trailing comment describes a scenario that has no test case in this file.
