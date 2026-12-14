---
source: src/infrastructure/runtime/after-commit.ts
source_sha256: 56e202df15f6e24430f52d92d462df5192759491e04e5c44b31f73b59069a8be
context_sha256: bcf64744598e7cec626c68a0e3b07de056a45e03aea697f9440de40926dfa902
generated_at: 2026-12-14T08:02:56.075020+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/after-commit.ts

## Purpose
Provides a helper for work that runs after a write has been committed, such as an audit row, an image hand-off, or a file removal. Because the write is already true, a failure in these steps must not become an error response. The helper logs the failure and lets the caller carry on.

## Key elements
- `afterCommit<T>(step, run, fallback, fields = {})`: the only export.
  - Runs `run`, which may be sync or async, inside a promise chain.
  - On success it resolves with what `run` returned.
  - On failure it logs an error and resolves with `fallback`.
  - It never rejects, so one failing step does not stop the next.
  - `step` is a label for the log line.
  - `fallback` is the value the caller would otherwise have received.
  - `fields` holds ids such as `{ userId }`, which are spread into the log entry so it can be found.

## Relationships
- `src/infrastructure/adapters/logger.ts`: supplies `logger`. On failure, `afterCommit` logs an error through it with the message `Post-commit step failed: <step>.`, the `fields`, and the `error`.
- `src/modules/notes/services/cover.ts`: a graph neighbor. Its post-commit work is the kind of step this helper wraps, but the details are not visible in this file.

## Notes
- A synchronous throw from `run` is also caught, because `run` is invoked inside `Promise.resolve().then(...)`.
- The error is logged but not rethrown, so callers cannot tell a failure from a normal result unless `fallback` is distinguishable.
- Pick `fallback` to match the type and meaning of the success value.
