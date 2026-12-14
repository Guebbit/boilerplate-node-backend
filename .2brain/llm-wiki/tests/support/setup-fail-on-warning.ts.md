---
source: tests/support/setup-fail-on-warning.ts
source_sha256: 240102009cb3452a358b5d49283bb49065e1b5ae343027a6b11ecefda996e974
context_sha256: 136fa0abf5af8563d379d67bc507812d06c78d971066db61ebf4c19e98898a6e
generated_at: 2026-12-14T08:51:13.870864+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/setup-fail-on-warning.ts

## Purpose
A Jest `setupFilesAfterEnv` bootstrap that makes any undeclared warning fail the test case that caused it. Covered sources are `console.warn`, `console.error`, and `process` `'warning'` events. The reasoning in the file is that deprecations, leaked listeners and driver warnings are findings, and a warning printed to a green run goes unread.

## Key elements
- `nextTick`: Node's real `process.nextTick`, captured at module load. Fake timers replace the sandbox's copy, and a faked tick would never run.
- `flushPendingWarnings()`: returns a promise that settles after one real tick. Node queues each emitted warning on the next tick, so without this flush a warning would land on the following case.
- `beforeEach` hook: flushes pending warnings, which drops what the previous case left in flight. It then starts watching with an empty slate.
- `afterEach` hook: flushes pending warnings so in-flight ones land, then finishes watching. This is where undeclared warnings fail the case.

The file has no exports. It works entirely through side-effect registration of the Jest hooks.

## Relationships
- `tests/support/expect-warning.ts`: provides the `warnings` object imported here. This file uses it in its `beforeEach` and `afterEach` hooks to start and finish watching for warnings. How a case declares an expected warning is defined in `expect-warning.ts`.

## Notes
- It relies on Jest's global `beforeEach` / `afterEach`, so it must be loaded through `setupFilesAfterEnv`, not as a regular module.
- The flush runs in both hooks. This keeps a warning attributed to the case that caused it, and not to the next one.
