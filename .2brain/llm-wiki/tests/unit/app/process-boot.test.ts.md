---
source: tests/unit/app/process-boot.test.ts
source_sha256: 59555c1a3bf446c5834707549bdf33c9999c06dd088b2da1e9ec7146275f69fb
context_sha256: 822b156fbac764b66069a52c3329ff8e6fd28f0ca98c9ed45a24e78c681a9ec4
generated_at: 2026-12-14T08:54:00.480090+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/process-boot.test.ts

## Purpose
Unit tests for `bootProcess` and `createStop` from `src/app/process-boot.ts`, the startup and shutdown logic shared by the web and worker processes. The tests pin down the order of boot steps and the shutdown behaviour (idempotent joining, listener cleanup, module settle hooks).

## Key elements
- `calls` / `step(name)`: a shared array and a factory. Each mocked boot step pushes its name to `calls`, so tests can assert the exact order.
- `shutdownInfra`: a `jest.fn` standing in for the lifecycle teardown. Tests inspect its call arguments: the server, the in-flight settle function and the modules settle function.
- Module mocks: database, cache, queue, validation messages, rendering, workers (`registerImageWriteback`), i18n (locale override refresh), jobs (`appJobs`), modules (`enabledModules`), server-lifecycle, settle and outbox. All are replaced with recorders or no-ops.
- `describe('bootProcess')`:
  - Boot order is `database`, `cache`, `queue`, `writeback`, `rendering`, `locale-refresh`, `validation-messages`.
  - After boot, the `job_stale_after_seconds` metric carries one series per job. The app job `sweep:app` is exported as `1800`, and the module job `sweep:module` (`staleAfter: 'none'`) as `+Inf`.
- `describe('createStop')`:
  - Passes the listener returned by its getter to `shutdownInfra`.
  - Calls the `forget` callback once teardown settles.
  - Concurrent `stop()` calls share one shutdown, so `shutdownInfra` runs once.
  - A `stop()` after a settled teardown starts a new shutdown, so `shutdownInfra` runs twice.
  - Forwards each module's `settle` hook with the same timeout budget, and skips modules that have none.

## Relationships
- `src/app/process-boot.ts`: the unit under test (`bootProcess`, `createStop`).
- `src/infrastructure/observability/metrics-registry.ts`: imported un-mocked. The test reads its `metricsRegistry` export to check the `job_stale_after_seconds` series exported by boot.
- `src/kernel/registry.ts`: supplies the `AppModule` type for the module stubs passed to `createStop`.
- `tests/support/stub.ts`: supplies `asStub`, which builds partial `Server` and `AppModule` objects.
- `src/infrastructure/persistence/revision-plugin.ts`: no direct interaction is visible in this file.

## Notes
- `jest.mock` calls sit before the imports of `metricsRegistry` and `bootProcess`, so the mocks apply when the module under test loads.
- `beforeEach` clears `calls` and resets mock call history with `jest.clearAllMocks()`.
- The metrics registry is real, not mocked, so its series persist across tests in the file.
