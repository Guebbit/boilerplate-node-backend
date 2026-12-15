---
source: tests/support/setup-fail-on-warning.ts
source_sha256: 240102009cb3452a358b5d49283bb49065e1b5ae343027a6b11ecefda996e974
context_sha256: 136fa0abf5af8563d379d67bc507812d06c78d971066db61ebf4c19e98898a6e
generated_at: 2026-12-14T13:31:31.215668+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/setup-fail-on-warning.ts

## Purpose
A per-test-file Jest bootstrap that makes any undeclared warning fail the test case that caused it. Deprecations, leaked listeners and driver warnings are treated as findings instead of noise in a green run. It covers `console.warn`, `console.error` and `process` `'warning'` events (forwarded in by `test-environment.ts`).

## Key elements
- `nextTick`: Node's real `process.nextTick`, captured at module load. Fake timers replace the sandbox's copy, and a faked tick would never run.
- `flushPendingWarnings()`: returns a promise that settles after one real tick. Node queues each emitted warning on the next tick, so this lets already-emitted warnings arrive before the next step. Without it, a warning lands on the case after the one that caused it.
- `beforeEach` hook: flushes pending warnings, which drops what the previous case left in flight. It then calls `warnings.start()` to watch from an empty slate.
- `afterEach` hook: flushes pending warnings, then calls `warnings.finish()`, which fails on any warning that was not declared.

## Relationships
- Imports `warnings` from `./expect-warning`. That module holds the `start()` and `finish()` logic and the way a case declares a warning it expects. This file only schedules those calls around each test.

## Notes
- It must be registered as a `setupFilesAfterEnv` entry, because it relies on Jest's `beforeEach` and `afterEach` globals.
- The flush before `start()` and before `finish()` is what ties each warning to the right case. Don't remove it or swap in a faked tick.
