---
source: tests/unit/support/expect-warning.test.ts
source_sha256: 6bc8d33be9ed59f5664c0fffdf3d639a320a684b3f4bdff4109f871b1331a6f2
context_sha256: 136fa0abf5af8563d379d67bc507812d06c78d971066db61ebf4c19e98898a6e
generated_at: 2026-12-14T14:19:28.327523+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/expect-warning.test.ts

## Purpose
Unit tests for the warning watcher in `tests/support/expect-warning.ts`, which fails a test case when an undeclared warning occurs. Each case runs a watcher against a fake console and a private emitter, so a failure points at the watcher itself rather than at a leak from the setup file's real watcher.

## Key elements
- `watched()`: test helper that builds a console of `jest.fn()` spies (`original`, plus a `target` copy), a private emitter backed by a `Set` of listeners, and a `createWarningWatcher(target, emitter)` that is already started. It returns `{ target, original, emitter, listeners, watcher }`.
- `describe('createWarningWatcher')`: covers the watcher's behaviour:
  - `finish()` throws on an undeclared `console.warn`, `console.error` or process warning. The messages follow the pattern `Unexpected warning: console.warn: …`. `Error` arguments are read by their message, and process warnings are reported by their `name`.
  - `expect()` accepts a declared warning by substring or by regular expression.
  - A declaration that never fired makes `finish()` throw `Declared warning never fired: …`.
  - Calls still pass through to the wrapped console.
  - `finish()` restores `warn` and `error` and removes all listeners.
  - `start()` resets state, so warnings from a previous case are not carried over.
- `describe('the real process')`: uses the real `expectWarning` with `process.emitWarning`. One case emits and then waits a `process.nextTick`. The other emits synchronously and relies on the warning being heard by the time the case ends.
- `describe('expectWarning')`: declares a warning on the setup file's watcher and provokes a real `console.warn`. The case passes, and an eslint `no-console` disable is applied with a stated reason.

## Relationships
- Imports `createWarningWatcher` and `expectWarning` from `@tests/expect-warning`, which maps to `tests/support/expect-warning.ts`. The first drives watchers built on fakes. The second is the declaration function bound to the watcher that the setup file runs.
- The setup file's real watcher is deliberately left out of the `createWarningWatcher` cases. It is only exercised in the `the real process` and `expectWarning` blocks.

## Notes
- The last two `describe` blocks depend on the global setup file having started the real watcher. Without it, the declared warnings would have nothing to match against.
