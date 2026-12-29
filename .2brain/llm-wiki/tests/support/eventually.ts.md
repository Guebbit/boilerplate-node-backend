---
source: tests/support/eventually.ts
source_sha256: ed7e05bfcb36b0d399b1e9fce5de6c039e8a6e8ef3b514e457eb112abfa29ceb
context_sha256: 334a8e804b50e038a78476fdd5fb87007bf17428a9e9aae8328091cb6245b154
generated_at: 2026-12-29T06:43:26.269323+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/eventually.ts

## Purpose
Shared test helpers for waiting on side effects that the code under test deliberately doesn't await, such as a detached mail enqueue or a fire-and-forget notice. They poll instead of sleeping a fixed time. They return as soon as the condition holds, so a fast machine pays nothing and a slow one gets the whole window.

## Key elements
- `eventually(done, windowMs = 3000)`: polls `done()` (sync or async, and it may read a database) every 20 ms until it returns true or the window closes. It never throws. If the condition is never met, the assertion that follows in the test fails with its own message.
- `retryUntil(attempt, deadlineMs, intervalMs)`: calls `attempt()` until it resolves. Each rejection is retried after `intervalMs`. Once the deadline has passed, the last rejection is rethrown. It returns the resolved value of type `T`.
- `pause(ms)`: a private timer-based delay shared by both helpers. It is not exported.

## Relationships
The neighbors listed in the graph are test files that use these helpers. They span account, api-keys, observability and personal-tokens module tests, plus `tests/integration` and `tests/broker`.
- The module integration and contract tests (for example `urgent-mail.test.ts`, `signup-mail-failure.test.ts` and `reset-request-timing.test.ts`) fit the use case in the file's own doc: waiting for detached side effects before they assert.
- The broker tests (`tests/broker/*`) and `tests/broker/support/rabbitmq.ts` fit the second use case: waiting for a container or socket that isn't up yet.
- The file only exports helpers. It imports nothing and doesn't depend on any of its neighbors.

## Notes
- The two helpers fail differently. `eventually` swallows the timeout and leaves the failure to the test's assertion. `retryUntil` rethrows the final attempt's error, because that error is the useful message.
- `retryUntil` checks the deadline only after an attempt rejects, so it can overrun `deadlineMs` by up to one attempt plus one interval.
- The polling interval in `eventually` is fixed at 20 ms and can't be configured.
