---
source: src/modules/webhooks/domain/backoff.ts
source_sha256: f1fc516f9008383e9b8fece5dca16220525611e739814fee763502db6a0ff942
context_sha256: b48a47516e83836de478bfe55c83a479f7509b3207a9f7646aff3d5b14dd836d
generated_at: 2026-12-14T12:36:09.484483+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/domain/backoff.ts

## Purpose
Defines the pure rules for webhook delivery retry backoff and subscription auto-disable. It gives the sweep, the worker and the unit tests one shared table instead of separate opinions about "how long until the next try". The numbers describe the shape of the backoff (short delays, then hours). They don't promise precision, because granularity is the sweep interval.

## Key elements
- `WEBHOOK_RETRY_DELAYS_MS`: delay in ms before each retry. It is indexed by the attempt that just failed (1-based, so index 0 is the wait after attempt 1). Values come from `retryRules.delaysMs`.
- `WEBHOOK_MAX_ATTEMPTS`: total attempts per delivery, which is the number of delay tiers plus 1.
- `nextRetryDelayMs(failedAttempt)`: returns the delay for that failed attempt, or `undefined` once all tiers are spent. `undefined` signals that the delivery should be marked `exhausted`.
- `nextAttemptAt(failedAttempt, now?)`: returns `now + delay` as a `Date`, or `undefined` when exhausted. `now` is injectable for tests.
- `WEBHOOK_MAX_CONSECUTIVE_FAILURES`: number of consecutive exhausted retry chains before auto-disable. Comes from `autoDisableRules.maxConsecutiveFailures`.
- `WEBHOOK_MIN_FAILING_MS`: minimum duration a failure streak must run before it can auto-disable. Comes from `autoDisableRules.minFailingMs`.
- `shouldAutoDisable(consecutiveFailures, failingSince, now?)`: returns true only when the failure count has reached the max and `failingSince` is defined and at least `WEBHOOK_MIN_FAILING_MS` old.

## Relationships
- `src/modules/webhooks/services/attempt.ts`: its `recordFailure` uses `nextAttemptAt` to stamp `nextAttemptAt` on the delivery row, per the doc comment.
- `src/modules/webhooks/domain/index.ts`: a graph neighbor of this file in the same domain folder.
- `src/modules/webhooks/tests/unit/backoff.test.ts`: unit tests for these rules, which take an injectable `now`.

## Notes
- The failure counter counts exhausted chains (a whole retry chain giving up), not individual failed attempts.
- Auto-disable needs both conditions: the chain count and the time floor. The time floor exists so a platform-side outage (blocked egress, broken DNS) doesn't exhaust every chain and auto-disable every busy subscriber at once.
- `nextRetryDelayMs` uses `failedAttempt - 1` as the index, so it is 1-based. The code does no bounds checking, so an attempt of 0 or less gives `undefined` through array indexing.
