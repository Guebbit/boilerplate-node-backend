---
source: tests/support/eventually.ts
source_sha256: ed7e05bfcb36b0d399b1e9fce5de6c039e8a6e8ef3b514e457eb112abfa29ceb
context_sha256: 71d99f9e6360a230401d2519c9c60a9920415108c5b55ab54c5c734941c85a89
generated_at: 2026-12-14T08:47:20.318343+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/eventually.ts

## Purpose
Test helpers for waiting on work the code under test deliberately doesn't await, such as a detached mail enqueue or a fire-and-forget notice. They poll instead of sleeping a fixed time, so they return as soon as the condition holds. Fast machines pay nothing, and slow ones get the whole window.

## Key elements
- `eventually(done, windowMs = 3000)`: polls `done` (sync or async, may read a database) every 20 ms until it returns true or the window closes. It never throws, so the assertion after it fails with its own message.
- `retryUntil(attempt, deadlineMs, intervalMs)`: calls `attempt` until it resolves, retrying each rejection after `intervalMs`. Once the deadline has passed, it rethrows the last rejection. It is meant for containers or sockets that aren't up yet, where the final failure is the useful message.
- `pause(ms)`: private `setTimeout`-based delay shared by both helpers.

## Relationships
The graph lists many neighbors, but the file itself imports nothing and shows no references to them. The neighbors are in the broker, replicas, integration, unit, k8s and support areas, and they presumably import these helpers. From this file alone, the only visible fact is the two exports and their intended use cases.

## Notes
- The two helpers fail differently. `eventually` swallows timeouts silently, and `retryUntil` surfaces the last error.
- `eventually` checks `done` first, then the deadline, so `done` always runs at least once.
- `retryUntil` checks the deadline only after a failed attempt, so the attempt that fails after the deadline is the one that gets rethrown. It always makes at least one attempt.
