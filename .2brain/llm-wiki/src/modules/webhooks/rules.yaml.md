---
source: src/modules/webhooks/rules.yaml
source_sha256: f8e39dc775af4bfdb388e64fb92dd2490259ae51236db8aa42c2f3fd6531adb0
context_sha256: cb29bbdf6ac1a299a9bb9627f2aca3affdf450e9b88c38a831e71f9661cee451
generated_at: 2026-12-14T12:38:59.436175+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/rules.yaml

## Purpose
Plain-data definition of webhook delivery's retry and auto-disable numbers. It exists so the PHP counterpart can copy the same values. The file is not read at boot. `npm run regenerate` generates a TypeScript rules file from it. Units are encoded in key names, and the file contains no expressions, so durations are written out in full.

## Key elements
- `retry.delaysMs`: `[5000, 300000, 1800000, 7200000, 36000000]`. These are the delays before each retry, in milliseconds. The list is indexed by the attempt that just failed (1-based), so the first entry is the wait after attempt 1 fails. The values are 5 s, 5 min, 30 min, 2 h and 10 h.
- `autoDisable.maxConsecutiveFailures`: `5`. This is the number of consecutive EXHAUSTED events before a subscription auto-disables. An EXHAUSTED event is a whole retry chain giving up, not a single failed attempt.
- `autoDisable.minFailingMs`: `259200000` (3 days). This is the minimum time a failure streak must run before it can trigger auto-disable. It matches Stripe's threshold. It is time-based so that a platform-side outage cannot disable every busy subscriber at once.

## Relationships
- A PHP twin copies these values.
- `src/modules/webhooks/alerts.yaml` is a graph neighbor. Nothing in this file's content references it, so no direct interaction is visible.

## Notes
- Edit this file, then regenerate. Because the file isn't read at boot, changes have no effect until the generated TypeScript file is regenerated with `npm run regenerate`.
- Keep the PHP twin in sync manually. The file describes the PHP side as copying the values.
- Auto-disable needs both conditions, the failure count and the minimum duration. The comments describe `minFailingMs` as a floor on streak length.
