---
source: tests/unit/support/container-engine.test.ts
source_sha256: cc797f14381992c52a69520908a5c66886634f42e0f2ce2b1c33865548d8847e
context_sha256: efb65060ffb6f441fc0426697e201c3820b42dc99c5aac0a40da0278f5a5d5bc
generated_at: 2026-12-14T09:34:00.298269+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/container-engine.test.ts

## Purpose
Unit tests for the test-support helpers that decide which leftover test containers are orphans, so a reaper can remove them. It covers `orphanedContainerIds` (the decision logic) and `isProcessAlive` (the liveness check that logic relies on).

## Key elements
- **`orphanedContainerIds` tests**
  - Given rows like `"<id> label=val,label=val"` and a liveness predicate, only containers whose owner pid is dead are returned. Label order within a row doesn't matter.
  - The owner pid is read from the label named by `OWNER_LABEL`, the name the container starter writes.
  - Rows with no usable owner pid are left alone: a bare id, no owner label, or `owner-pid=0` all yield `[]`.
- **`isProcessAlive` tests**
  - Returns `true` for `process.pid`.
  - Returns `false` for an unowned pid (`4_206_649`).
  - Returns `true` when `process.kill` throws `EPERM`. The test mocks `process.kill` with `jest.spyOn` and restores it in a `finally` block.

## Relationships
- Imports `OWNER_LABEL` and `orphanedContainerIds` from `@tests/container-engine`, which is `tests/support/container-engine.ts`.
- Imports `isProcessAlive` from `@tests/process-alive`, which is `tests/support/process-alive.ts`.
- The `orphanedContainerIds` tests inject the liveness predicate directly (`(pid) => pid === 100`, `() => false`) instead of using `isProcessAlive`. The two units are tested independently.

## Notes
- The `EPERM` case is intentional. A process owned by another user still counts as alive, because treating it as dead would reap containers belonging to a live run.
- The `isProcessAlive` tests use the real `process.kill`, except in the `EPERM` case.
- The "pid nothing owns" test assumes `4_206_649` is not a running process. That is above the default Linux pid limit, but the file doesn't say so.
