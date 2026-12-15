---
source: tests/support/expect-warning.ts
source_sha256: c4776dfbdfe94736761e797a70971b1324ce77341ba32d0caff6aced7fbef687
context_sha256: 21be3f3d2181a7b85124ec0114d93e9d0779142aa5193a3adbe0e4acdf46aba1
generated_at: 2026-12-14T13:26:19.982292+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/expect-warning.ts

## Purpose
Makes an unexpected warning fail the test case that caused it, unless the case declared it expects one. It watches `console.warn`, `console.error`, and `process` `'warning'` events (for example a DeprecationWarning, a MaxListenersExceededWarning or a driver warning). A green run would otherwise hide all three. It replaces `jest-fail-on-console`, which has no must-fire check and cannot see process warnings.

## Key elements
- `WarningMatcher`: a `string` (substring match) or a `RegExp`.
- `ConsoleTarget`: the `warn` and `error` methods of `Console`, which are the ones watched.
- `WarningEmitter`: the slice of `process` used, with `on` and `off` for `'warning'`.
- `createWarningWatcher(target, emitter)`: a factory that watches one console and one emitter across a single case. The parameters let it be tested against fakes. It returns:
  - `start()`: clears recorded and declared warnings, wraps `warn` and `error` so each call is recorded and still passed to the original (so it still prints), and subscribes to process warnings.
  - `expect(matcher)`: declares that the case warns.
  - `finish()`: unsubscribes, restores the original console methods, and throws if any warning was unexpected or any declaration never fired. The error lists each `Unexpected warning: <source>: <text>` and each `Declared warning never fired: <matcher>`.
- `warnings`: the single watcher instance, built on the real `console` and `process`.
- `expectWarning(matcher)`: the function a test case calls to declare an expected warning.

## Relationships
- `tests/support/setup-fail-on-warning.ts` runs the shared `warnings` watcher around every case, calling `start` and `finish`.
- `tests/unit/support/expect-warning.test.ts` is the unit test for this module.
- `tests/unit/scripts/pairing/spec-identity.test.ts` is a graph neighbor. This file doesn't show how it uses the module, but a case reaches the watcher only through `expectWarning`.
- `tests/support/routes.ts` is listed as a graph neighbor. No interaction is visible in this file.

## Notes
- Matching uses the bare warning text only. The source (`console.warn`, `DeprecationWarning`) appears only in the failure report.
- Console arguments are joined with spaces. An `Error` argument contributes its `message`, and other arguments go through `util.format`.
- A declaration passes if any seen warning matches it, so one declaration can cover several warnings. A declaration that matches nothing fails the case, so stale declarations are caught.
- A case that spies on the console itself sits on top of this watcher and never reaches it, so it keeps control of its own expectations.
- A process warning is recorded as its `name` (source) and `message` (text).
