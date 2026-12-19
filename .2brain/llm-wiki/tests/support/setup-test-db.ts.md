---
source: tests/support/setup-test-db.ts
generated_at: 2026-12-19T04:44:52.100725+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/setup-test-db.ts

## Purpose
Provides a single call, `setupTestDb()`, that gives a test file a clean Mongo database lifecycle. Each test file gets its own database on the run's shared in-memory mongod. That database is empty at the start of every `it()`, so tests can assert absolute counts. It also makes sure background outbox work has finished before the next test starts or the connection closes.

## Key elements
- `setupTestDb()` is the only export. It registers four Jest hooks, in this order:
  - `beforeAll(connect)` connects to the database.
  - `afterEach(settleOutboxNudges)` waits for background outbox relay passes to finish after each test.
  - `afterAll(() => settleOutboxNudges().then(disconnect))` settles the outbox one last time, then disconnects.
  - `beforeEach(clearAll)` wipes the data before every test.

## Relationships
- It imports `settleOutboxNudges` from `src/kernel/outbox.ts`. That function drains the background relay pass started by a write that announces an event. Without the drain, listeners could write into the next test's wiped database, outlive `resetDomainEvents`, or touch the client after `disconnect`.
- It imports `connect`, `disconnect` and `clearAll` from `./database`, the sibling module that does the actual database work.
- The module integration tests (admin-key, notes capabilities, service and sitemap) and the contract tests (notes API, site operator, authorization, config, etag, idempotency, request, system, unknown query params, write methods) are its consumers. Each calls `setupTestDb()` once to get the lifecycle.

## Notes
- Call it at the top level of a test file, not inside a `describe`. Otherwise the hooks only wrap that block.
- The outbox-draining `afterEach` is declared first on purpose. jest-circus runs `afterEach` hooks in declaration order, so the drain runs before the file's own `afterEach` unregisters listeners.
- Data is wiped per test, not per file. This avoids order dependence, where a suite passes in its written order but fails when a case is added above it or `it.only` is used. The comments describe the cost as microseconds per collection on an in-memory server.
- Nothing is seeded. Tests create their own data through a module's factories file (`tests/factories.ts` within that module), so each case's dependencies are visible in the case.
