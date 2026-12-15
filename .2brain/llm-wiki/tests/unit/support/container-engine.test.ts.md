---
source: tests/unit/support/container-engine.test.ts
source_sha256: cc797f14381992c52a69520908a5c66886634f42e0f2ce2b1c33865548d8847e
context_sha256: efb65060ffb6f441fc0426697e201c3820b42dc99c5aac0a40da0278f5a5d5bc
generated_at: 2026-12-14T14:19:08.615472+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/container-engine.test.ts

## Purpose
Unit tests for the test-infrastructure helpers that decide which leftover test containers are orphans (the "reaper's decision") and whether a given process is still alive. It guards against reaping containers that belong to a live test run.

## Key elements
- **`describe('orphanedContainerIds')`** – checks that, given rows of `<id> <labels>` and an aliveness predicate:
  - only containers whose owner pid is dead are returned, regardless of label order;
  - the pid is read from the label named by `OWNER_LABEL` (the name the container starter writes);
  - rows with no usable owner pid are left alone: a bare id, no owner label, or a pid of `0`.
- **`describe('isProcessAlive')`** – checks that:
  - the current process (`process.pid`) is alive;
  - an unowned pid (`4_206_649`) is not alive;
  - an `EPERM` error from `process.kill` (mocked with `jest.spyOn`) counts as alive. A process owned by another user is still running, and reaping it would kill a live run.

## Relationships
- Imports `OWNER_LABEL` and `orphanedContainerIds` from `@tests/container-engine`, which maps to `tests/support/container-engine.ts`.
- Imports `isProcessAlive` from `@tests/process-alive`, which maps to `tests/support/process-alive.ts`.
- `orphanedContainerIds` takes the liveness check as a parameter. These tests pass inline predicates and do not call `isProcessAlive` there. The two are tested separately.

## Notes
- The `EPERM` test restores `process.kill` in a `finally` block so the mock does not leak into other tests.
- The "dead pid" test relies on `4_206_649` not belonging to any running process. This is a likely but not guaranteed assumption.
