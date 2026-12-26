---
source: tests/support/eventually.ts
source_sha256: ed7e05bfcb36b0d399b1e9fce5de6c039e8a6e8ef3b514e457eb112abfa29ceb
context_sha256: 504151f9fd74183a16ae3c82eaf153f438e3e97fc6d687a3f55ff820bacd198d
generated_at: 2026-12-25T00:52:07.403342+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/eventually.ts

## Purpose
Test helpers for waiting on side effects that the code under test deliberately doesn't await, such as a detached mail enqueue or a fire-and-forget notice. They poll instead of sleeping a fixed time. A fast machine returns as soon as the condition holds, and a slow one gets the whole window.

## Key elements
- `eventually(done, windowMs = 3000)`: polls `done` (sync or async, may read a database) every 20 ms until it returns true or the window closes. It never throws and never reports a timeout. The assertion after it is meant to fail with its own message.
- `retryUntil(attempt, deadlineMs, intervalMs)`: calls `attempt` until it resolves, and retries each rejection after `intervalMs`. Once the deadline has passed, it rethrows the last rejection. It's meant for containers or sockets that aren't up yet, where the final failure is the useful message.
- `pause(ms)`: a private timer-promise helper shared by both functions. It isn't exported.

## Relationships
The neighbor list gives dependency-graph links only. This file's content doesn't show which helper each neighbor uses, so the following is inferred from names and purpose.
- Account, api-keys, personal-tokens and observability tests under `src/modules/*/tests/` (integration and contract) are the likely consumers of `eventually`. Their subjects, such as mail timing and activity, match detached side effects.
- `tests/broker/*` and `tests/broker/support/rabbitmq.ts`, plus `k8s/drill.ts` and `k8s/probe.ts`, are the likely consumers of `retryUntil`. Their subjects, brokers and cluster probes, match services that may not be up yet.

## Notes
- The two helpers fail differently. `eventually` swallows timeouts silently, so always follow it with an assertion. `retryUntil` rejects with the last attempt's error.
- `retryUntil` checks the deadline only after a failed attempt, using `Date.now() > deadline`. A slow attempt can therefore run past `deadlineMs` before the error surfaces.
- `eventually` always evaluates `done` at least once, even with a zero window.
