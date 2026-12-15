---
source: tests/unit/app/process-boot.test.ts
source_sha256: 59555c1a3bf446c5834707549bdf33c9999c06dd088b2da1e9ec7146275f69fb
context_sha256: 822b156fbac764b66069a52c3329ff8e6fd28f0ca98c9ed45a24e78c681a9ec4
generated_at: 2026-12-14T13:35:18.683625+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/process-boot.test.ts

## Purpose
Unit tests for `bootProcess` and `createStop` from `@app/process-boot`, the startup and shutdown logic shared by the web and worker processes. The tests check that startup steps run in the right order and that shutdown is idempotent while a teardown is running.

## Key elements
- **`calls` / `step(name)`**: a shared log of executed steps. `step` builds a mock that records its name and resolves.
- **`shutdownInfra`**: a `jest.fn` standing in for the lifecycle teardown. It records its arguments (server, in-flight settle, modules settle) and does not run a real teardown.
- **`jest.mock(...)` block**: replaces the database, cache, queue, validation messages, rendering, workers, i18n, jobs, modules, server lifecycle, settle and outbox dependencies. The job list is stubbed as one app job (`sweep:app`, `staleAfter: 1800`) and one module job (`sweep:module`, `staleAfter: 'none'`).
- **`describe('bootProcess')`**:
  - Checks the exact call order: `database`, `cache`, `queue`, `writeback`, `rendering`, `locale-refresh`, `validation-messages`.
  - Checks that the real `metricsRegistry` exposes `job_stale_after_seconds` for each job, with `1800` for the app job and `+Inf` for the module job that opted out.
- **`describe('createStop')`**:
  - Passes the given server to `shutdownInfra`.
  - Calls the `forget` callback once after the teardown settles.
  - Concurrent `stop()` calls share one shutdown, so `shutdownInfra` runs once.
  - A `stop()` after the first one has settled starts a new shutdown, so `shutdownInfra` runs twice.
  - Passes the modules' `settle` hooks to the teardown, calls each with the same timeout (1234), and skips modules that have none.

## Relationships
- **`src/app/process-boot.ts`**: the module under test (`bootProcess`, `createStop`).
- **`src/infrastructure/observability/metrics-registry.ts`**: imported unmocked. The test reads `job_stale_after_seconds` from `metricsRegistry`.
- **`src/kernel/registry.ts`**: supplies the `AppModule` type for the module stubs.
- **`tests/support/stub.ts`**: supplies `asStub`, which builds partial `Server` and `AppModule` objects.
- **`src/infrastructure/persistence/revision-plugin.ts`**: not referenced in this file. It is only a graph neighbor.

## Notes
- The expected call order is the behaviour under test. Translations (locale refresh) must load before the validation messages that resolve through them, and the stores must connect before anything reads them.
- `jest.clearAllMocks()` and clearing `calls` run in `beforeEach`, so each test starts with a clean call log.
- Some mocks use relative paths (`../../../src/app/...`) and others use aliases (`@infrastructure/...`).
