---
source: tests/support/expect-warning.ts
source_sha256: c4776dfbdfe94736761e797a70971b1324ce77341ba32d0caff6aced7fbef687
context_sha256: 21be3f3d2181a7b85124ec0114d93e9d0779142aa5193a3adbe0e4acdf46aba1
generated_at: 2026-12-14T08:47:26.673592+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/expect-warning.ts

## Purpose
Makes an unexpected warning fail the test case that caused it, unless the case declared it expects one. It watches `console.warn`, `console.error`, and `process` `'warning'` events (e.g. DeprecationWarning, MaxListenersExceededWarning, driver warnings), which a green run would otherwise hide. It replaces `jest-fail-on-console`, which has no must-fire check and cannot see process warnings.

## Key elements
- `WarningMatcher`: a substring or `RegExp` that a declared warning is matched against.
- `ConsoleTarget`: the `warn`/`error` slice of `Console` that gets wrapped.
- `WarningEmitter`: the `on`/`off` slice of `process` used for `'warning'` events.
- `createWarningWatcher(target, emitter)`: factory (parameterised so it can be tested against fakes) returning:
  - `start()`: clears state, saves the original console methods, wraps `warn`/`error` (recording each call, then calling the original so output still prints), and subscribes to process warnings.
  - `expect(matcher)`: declares a warning that this case must produce.
  - `finish()`: unsubscribes, restores the console methods, then throws one `Error` listing every undeclared warning (`Unexpected warning: <source>: <text>`) and every declaration that never fired (`Declared warning never fired: <matcher>`).
- `warnings`: the single shared watcher built on the real `console` and `process`.
- `expectWarning(matcher)`: the public API a test calls to declare that it warns. A declaration that goes stale fails the case.

## Relationships
- `tests/support/setup-fail-on-warning.ts` runs the `warnings` watcher (`start`/`finish`) around every case. Test cases only reach it through `expectWarning`.
- `tests/unit/support/expect-warning.test.ts` is the unit test for this module.
- `tests/unit/scripts/pairing/spec-identity.test.ts` and `tests/support/routes.ts` are listed as graph neighbors; no interaction with them is visible in this file.

## Notes
- Matching uses only the warning text. The source (`console.warn`, `DeprecationWarning`, etc.) appears only in the failure report.
- Console arguments are joined with spaces. An `Error` argument contributes its `message`, and other arguments go through `util.format`.
- Matching is not one-to-one. A single declaration satisfies any number of matching warnings, and a warning is expected if any declaration matches it.
- A case that spies on the console itself sits on top of this watcher and never reaches it, so it controls its own expectations.
