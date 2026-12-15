---
source: src/modules/webhooks/tests/unit/backoff.test.ts
source_sha256: 51156171dc3776c1e4b625a8c64182e0020c8b39b5ab8645f3ceb4c45aa52a70
context_sha256: 6736011fbd8b7f76093f9ad450c5fbcef3730e2002629b5154a030076af3c772
generated_at: 2026-12-14T12:44:30.773731+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/unit/backoff.test.ts

## Purpose
Unit tests for the webhook retry backoff schedule and the auto-disable rule. These are pure rules defined in `src/modules/webhooks/domain/backoff.ts`. The tests pin down the retry delay tiers, the maximum attempt count, next-attempt timestamp calculation, and when a failing webhook should be automatically disabled.

## Key elements
- **`nextRetryDelayMs` tests**
  - Given a 1-based attempt number that just failed, it returns the matching entry of `WEBHOOK_RETRY_DELAYS_MS`.
  - It returns `undefined` once every tier is spent, which signals exhaustion.
  - The delays strictly increase.
- **`WEBHOOK_MAX_ATTEMPTS` test**: it equals `WEBHOOK_RETRY_DELAYS_MS.length + 1`, one initial try plus one per retry tier.
- **`nextAttemptAt` tests**
  - It adds the tier delay to a supplied `Date`.
  - It returns `undefined` at `WEBHOOK_MAX_ATTEMPTS`.
  - Without a clock argument it uses the real `Date.now()`. The test checks a before/after time window instead of an exact value.
- **`shouldAutoDisable` tests**
  - It is `false` below `WEBHOOK_MAX_CONSECUTIVE_FAILURES`, however old the streak is.
  - It is `false` at or above the count threshold when the streak is too recent, including when `failingSince` equals `now`.
  - It is `false` when `failingSince` is `undefined`.
  - It is `true` only when both the count threshold and the `WEBHOOK_MIN_FAILING_MS` time floor are met. This includes exactly at the floor, and counts above the threshold.
  - Without a clock argument it uses the real clock.

## Relationships
- Tests the rules in `src/modules/webhooks/domain/backoff.ts`.
- Imports every symbol through the domain barrel, `@modules/webhooks/domain` (`src/modules/webhooks/domain/index.ts`), not from `backoff.ts` directly. So it also checks that these constants and functions are re-exported there.

## Notes
- Expectations are derived from the exported constants (e.g. `WEBHOOK_RETRY_DELAYS_MS`) rather than hardcoded numbers. The tests therefore don't assert specific delay values or thresholds, only the relationships between them.
- Attempt numbers are 1-based: `nextRetryDelayMs(1)` returns the first tier.
- The default-clock tests use the real time (no fake timers). The `nextAttemptAt` one uses a time window to tolerate the gap between capturing `before` and the call.
