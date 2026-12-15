---
source: tests/unit/app/process-error-handlers.test.ts
source_sha256: 68122c1c13d8db2e44b6cd4d239cf476af150f25b281f5331a7110d76cf8a391
context_sha256: 44c202ddf8e849b44ef290db774a4005c45ab87f1f55762054cda704b68979c8
generated_at: 2026-12-14T13:35:27.342021+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/process-error-handlers.test.ts

## Purpose
Unit tests for the process-level `uncaughtException` and `unhandledRejection` handlers installed by `installErrorHandling` in `src/app/error-handling.ts`. A process listener replaces Node's default crash behavior (and Jest's own rejection reporting), so the tests pin down two opposing properties. Outside a test runner, the handlers always log, and the exception handler also always exits. Under a test runner, nothing is installed, so Jest keeps reporting failures against the test that caused them.

## Key elements
- `appStub()`: a minimal Express app stub (`{ use: jest.fn() }`) built with `asStub`.
- `removers` and `afterEach`: collect cleanup callbacks that remove the listeners each case added. They run even if a case fails. `afterEach` also calls `jest.restoreAllMocks()`.
- `installUnder(nodeEnv)`: sets `NODE_ENV` via `setEnvironment`, calls `installErrorHandling`, and diffs `process.listeners(...)` before and after. It returns `{ addedExceptions, addedRejections }` and registers their removal. The rejection listeners are cast to `(reason: unknown) => void`.
- `uncaughtException` tests:
  - Under `test`, no listener is added.
  - Under `development` and `production` (`it.each`), exactly one listener is added. Calling it with `new Error('boom')` logs `process.uncaughtException` through `auditLogger.error`, with the raw `error` and `origin: 'uncaughtException'`. It then calls `process.exit(1)`.
- `unhandledRejection` tests:
  - Under `test`, no listener is added.
  - Under `development` and `production`, exactly one listener is added. Calling it audits `process.unhandledRejection` with the raw reason under `error`. It does not exit.

## Relationships
- `src/app/error-handling.ts`: the module under test (`installErrorHandling`).
- `src/infrastructure/adapters/logger.ts`: provides `auditLogger`, whose `error` method is spied on. A comment notes that `redactFormat` in this module serializes the raw Error (name and stack included).
- `tests/support/environment.ts`: `setEnvironment` switches `NODE_ENV` per case.
- `tests/support/stub.ts`: `asStub` builds the typed app stub.

## Notes
- Listeners are process-global and the tests install real ones. Cleanup relies on removing exactly the listeners each case added. A leaked handler would silence the runner for the rest of the suite.
- `process.exit` is mocked, because the real call would end the Jest worker.
- The logging call is asserted to happen before the exit.
- The exception handler exits and the rejection handler only audits and continues, which is deliberate. An uncaught exception leaves the process in an unknown state, while a rejection does not.
- Tests assert the raw `Error` is passed under `error`, not a hand-picked `message` or `{name, message}` object.
