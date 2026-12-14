---
source: tests/unit/support/expect-warning.test.ts
source_sha256: 6bc8d33be9ed59f5664c0fffdf3d639a320a684b3f4bdff4109f871b1331a6f2
context_sha256: 136fa0abf5af8563d379d67bc507812d06c78d971066db61ebf4c19e98898a6e
generated_at: 2026-12-14T09:34:20.876710+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/expect-warning.test.ts

## Purpose
Unit tests for the warning watcher in `tests/support/expect-warning.ts`, which fails a test case on any undeclared warning. Each case drives a watcher against a fake console and a private event emitter, so a failure points at the watcher itself and not at a leak from the real console or process that the setup file already watches.

## Key elements
- `watched()` — helper that builds a fake console (`warn`/`error` as `jest.fn()` spies), a private emitter backed by a `Set` of listeners, creates a watcher with `createWarningWatcher(target, emitter)`, and starts it. Returns `{ target, original, emitter, listeners, watcher }`.
- `describe('createWarningWatcher')` — covers the watcher's behavior:
  - An undeclared `console.warn` or `console.error` fails at `finish()` with `Unexpected warning: console.warn: ...`. An `Error` argument is read by its message.
  - A process `warning` event (e.g. a `DeprecationWarning`) also fails, reported as `name: message`.
  - A warning declared with `watcher.expect()` passes, matched by substring or by pattern (a regular expression such as `/socket/`).
  - A declared warning that never fired fails with `Declared warning never fired: ...`.
  - Calls still reach the original console, so output stays visible.
  - `finish()` restores the console methods and removes the emitter listener.
  - `start()` resets state, so a warning from a previous case is not carried over.
- `describe('the real process')` — checks that the real watcher hears `process.emitWarning`, both after a `nextTick` and when raised synchronously and the case then ends.
- `describe('expectWarning')` — checks that the exported `expectWarning` declares a warning on the setup file's watcher, so a case that provokes a real `console.warn` passes.

## Relationships
- Imports `createWarningWatcher` and `expectWarning` from `@tests/expect-warning`, which is `tests/support/expect-warning.ts`, the module under test.
- The `createWarningWatcher` cases are isolated from the global watcher. The `the real process` and `expectWarning` cases use the watcher the setup file runs.

## Notes
- The `console.warn` in the last test carries an `eslint-disable-next-line no-console` comment because the warning is provoked on purpose.
- The "real process" cases have no explicit assertions. They pass only because the declared warning is observed, and the watcher would fail the case otherwise.
