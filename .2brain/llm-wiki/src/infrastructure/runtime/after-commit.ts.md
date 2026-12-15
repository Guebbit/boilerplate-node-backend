---
source: src/infrastructure/runtime/after-commit.ts
source_sha256: 56e202df15f6e24430f52d92d462df5192759491e04e5c44b31f73b59069a8be
context_sha256: 017770c700f74e3acbffa0c902445099e56efe5c9162a2da9615cec98b2de4da
generated_at: 2026-12-14T10:54:34.094674+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/after-commit.ts

## Purpose
Provides a helper for work that runs after a write has been committed (for example an audit row, an image hand-off, or a file removal). The write is already true, so a failure in these steps must not become an error response. The helper logs the failure and lets the caller carry on.

## Key elements
- `afterCommit<T>(step, run, fallback, fields = {})`: the module's only export. It runs `run`, which may be sync or async, and returns a `Promise<T>`.
  - `step` is a label that appears in the log line.
  - `fallback` is returned if `run` throws or rejects. It should be the value the caller would otherwise have received.
  - `fields` holds extra identifiers, such as `{ userId }`, that are spread into the log entry.
  - On failure it calls `logger.error` with the message `Post-commit step failed: <step>.`, plus `fields` and `error`.

## Relationships
- `src/infrastructure/adapters/logger.ts`: provides the `logger` used to report failed steps.
- `src/modules/notes/services/cover.ts` and `src/modules/users/services/image.ts`: graph neighbors of this file. The file's own code does not reference them. Their link is not visible here, though the module doc mentions image hand-off and file removal as typical post-commit steps.

## Notes
- The returned promise never rejects. Both synchronous throws and async rejections from `run` are caught, because `run` is invoked inside a `Promise.resolve().then(...)` chain.
- Each call is independent, so one failing step does not stop the next.
- Failures are only logged, with no retry or other handling. Use this helper only where losing the step's effect is acceptable.
