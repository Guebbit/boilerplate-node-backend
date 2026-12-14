---
source: tests/unit/app/process-error-handlers.test.ts
source_sha256: 68122c1c13d8db2e44b6cd4d239cf476af150f25b281f5331a7110d76cf8a391
context_sha256: 44c202ddf8e849b44ef290db774a4005c45ab87f1f55762054cda704b68979c8
generated_at: 2026-12-14T08:54:13.247854+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/process-error-handlers.test.ts

## Purpose
Unit tests for the process-level `uncaughtException` and `unhandledRejection` listeners installed by `installErrorHandling` in `src/app/error-handling.ts`. They pin two opposing properties for both events: outside a test runner the handler must always log (and, for exceptions, always exit), while under a test runner (`NODE_ENV=test`) no handler may be installed. Under Jest, a registered listener would replace Jest's own handler and hide real failures.

## Key elements
- `appStub()`: a minimal Express app stub (`{ use: jest.fn() }`) built with `asStub`, enough for `installErrorHandling(app)`.
- `removers` and the `afterEach` hook: after every case, the hook runs the registered removers and calls `jest.restoreAllMocks()`. This removes the real process listeners a case installed, even if the case failed.
- `installUnder(nodeEnv)`: snapshots the existing listeners, calls `setEnvironment({ NODE_ENV })`, then calls `installErrorHandling`. It diffs the listener lists to find what was added and registers a remover for them. It returns `{ addedExceptions, addedRejections }`. The rejection listeners are cast to `(reason: unknown) => void`.
- `uncaughtException` suite:
  - Under `test`, no listener is added.
  - Under `development` and `production` (`it.each`), exactly one listener is added. Invoked with `new Error('boom')`, it calls `auditLogger.error('process.uncaughtException', { error: {message: 'boom'}, origin: 'uncaughtException' })` and then `process.exit(1)`. `process.exit` is stubbed.
- `unhandledRejection` suite:
  - Under `test`, no listener is added.
  - Under `development` and `production`, exactly one listener is added. Invoked with an Error, it calls `auditLogger.error('process.unhandledRejection', { error: {message: 'nobody caught me'} })`. It does not exit; the file says a rejection leaves the process in a defined state.

## Relationships
- `src/app/error-handling.ts`: the unit under test, via `installErrorHandling`.
- `src/infrastructure/adapters/logger.ts`: the file imports `auditLogger` from it and spies on and mocks its `error` method. The comments note that its `redactFormat` serializes the raw Error, so tests expect the Error object under `error` rather than a hand-picked `message`.
- `tests/support/environment.ts`: `setEnvironment` sets `NODE_ENV` for each case.
- `tests/support/stub.ts`: `asStub` types the Express app stub.

## Notes
- Listeners are process-global and real ones are installed, so cleanup through `removers` is essential. A leaked handler would silence the runner for the rest of the suite.
- `process.exit` is stubbed in the exception test because it would otherwise end the Jest worker.
- The exception test asserts that the log call and the exit both happen. The header comment says the audit write must come before the exit, but the assertions only check that each call occurred, not their order.
