---
source: tests/support/expect-warning.ts
source_sha256: c4776dfbdfe94736761e797a70971b1324ce77341ba32d0caff6aced7fbef687
context_sha256: e9e96d6492445a1fd0b072edd89efcaab355da191b1cd4e2108575b572371503
generated_at: 2026-12-19T04:44:41.849570+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/expect-warning.ts

## Purpose
Makes an unexpected warning fail the test case that caused it, unless the case declared it expects one. It watches `console.warn`, `console.error`, and `process` `'warning'` events (DeprecationWarning, MaxListenersExceededWarning, driver warnings), which a green run would otherwise hide. It replaces `jest-fail-on-console`, which has no must-fire check and can't see process warnings.

## Key elements
- `createWarningWatcher(target, emitter)`: factory taking a console-like target and a process-like emitter, so it can be tested against fakes. It returns three functions:
  - `start()`: clears recorded and declared warnings, wraps `warn` and `error` to record each call and then pass it through so it still prints, and subscribes to `'warning'`.
  - `expect(matcher)`: declares an expected warning.
  - `finish()`: unsubscribes, restores the original console methods, and throws an `Error` if any warning was undeclared or any declaration never fired.
- `warnings`: the single shared watcher, built from the real `console` and `process`.
- `expectWarning(matcher)`: the function test cases call to declare a warning. It delegates to `warnings.expect`.
- Types:
  - `WarningMatcher`: a `string` (substring match) or a `RegExp`.
  - `ConsoleTarget`: `Pick<Console, 'warn' | 'error'>`.
  - `WarningEmitter`: the `on`/`off` slice of `process` for `'warning'`.

## Relationships
- `setup-fail-on-warning.ts` starts and finishes the shared `warnings` watcher around every case. A case only interacts with it through `expectWarning`.
- `tests/unit/support/expect-warning.test.ts` is the unit test for this module.
- `tests/unit/scripts/pairing/spec-identity.test.ts` and `tests/unit/scripts/testing/machine-budget.test.ts` are listed as graph neighbors. The file content doesn't show how they use it.
- `tests/support/routes.ts` is also a listed neighbor. The file content shows no interaction with it.

## Notes
- Matching runs against the bare warning text. The source (`console.warn`, a warning's `name`) appears only in the failure report.
- Console arguments are joined with `util.format`. An `Error` argument contributes only its `message`.
- A declared matcher can match several warnings. Any warning matching any declared matcher counts as expected.
- A case that spies on the console itself sits on top of this watcher and never reaches it, so it controls its own expectations.
