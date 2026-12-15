---
source: tests/support/eventually.ts
source_sha256: ed7e05bfcb36b0d399b1e9fce5de6c039e8a6e8ef3b514e457eb112abfa29ceb
context_sha256: db9e8bdd4ad779c50aac906817d12f81cac896474a3a57b2737637f6d9084d20
generated_at: 2026-12-14T13:26:10.563014+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/eventually.ts

## Purpose
Shared test helpers for waiting on side effects that the code under test deliberately does not await, such as a detached mail enqueue or a fire-and-forget notice. They poll instead of sleeping a fixed time. A fast machine returns as soon as the condition holds, and a slow one gets the whole window.

## Key elements
- `pause(ms)` (private): returns a promise that resolves after `ms` via `setTimeout`. Both helpers share it.
- `eventually(done, windowMs = 3000)`: polls `done()` (sync or async, and it may read a database) every 20 ms until it returns true or the window closes. It never throws. Its only outcome is that it returns, and the test's own assertion afterwards fails with its own message.
- `retryUntil(attempt, deadlineMs, intervalMs)`: calls `attempt()` repeatedly. A rejection is retried after `intervalMs` until the deadline has passed, then the last rejection is rethrown. It resolves with the value of the first successful attempt. It is meant for a container or socket that is not up yet.

## Relationships
The listed neighbors are the files linked to this module in the dependency graph. They include account, api-keys and observability module tests, the `tests/broker/*` suites with `tests/broker/support/rabbitmq.ts`, `tests/integration/*` tests, and `k8s/drill.ts` and `k8s/probe.ts`. From the code alone, they are presumably consumers of these two helpers. This file imports nothing itself.

## Notes
- Choose by failure mode. Use `eventually` when a later assertion should report the failure. Use `retryUntil` when the final attempt's error is the useful message.
- `eventually` checks `done` at least once, even with a zero window.
- `retryUntil` checks the deadline only after a failed attempt and uses a strict `>`. It always makes at least one attempt. The total time can overrun `deadlineMs` by up to one `intervalMs` plus the duration of one attempt.
- `retryUntil` has no per-attempt timeout, so a hanging `attempt` is never interrupted.
