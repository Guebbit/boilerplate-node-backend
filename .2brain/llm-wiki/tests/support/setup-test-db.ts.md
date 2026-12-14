---
source: tests/support/setup-test-db.ts
generated_at: 2026-12-14T08:51:29.362327+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/setup-test-db.ts

## Purpose

Provides a single call, `setupTestDb()`, that gives any Mongo-touching test suite a consistent database lifecycle. Each test file gets its own database on the run's shared in-memory mongod, and that database is empty at the start of every `it()`. This lets cases assert absolute counts and avoids order dependence.

## Key elements

- `setupTestDb()` is the only export. It registers four Jest hooks:
  - `beforeAll(connect)` connects to the database.
  - `afterEach(settleOutboxNudges)` drains background outbox relay work after each test.
  - `afterAll(() => settleOutboxNudges().then(disconnect))` drains once more, then disconnects.
  - `beforeEach(clearAll)` wipes the data before every test.

## Relationships

- `./database` supplies `connect`, `disconnect` and `clearAll`.
- `src/kernel/outbox.ts` supplies `settleOutboxNudges`. A write that announces an event starts a background relay pass that runs listeners, and this function waits for those passes to finish.
- The neighbouring integration and contract test files import `setupTestDb` and call it for their database lifecycle. These are the admin-key, notes, site operator and `tests/contract/*` suites listed as neighbours.

## Notes

- Call it at the top level of a test file, not inside a `describe`. Inside a `describe`, the hooks only wrap that block.
- Hook order matters. The `afterEach` drain is declared before the file's own `afterEach`, so under jest-circus it runs first, before listeners are unregistered. This stops a background relay pass from writing into the next test's wiped database, outliving the file's `resetDomainEvents`, or touching the client after `disconnect`.
- Wiping happens per test, not per file. A suite that leaves rows behind would otherwise pass only in its written order and break when a case is added above it or an `it.only` is used.
- It seeds nothing. Tests create their own data through the factories of the module under test (the source comment points to a per-module `tests/factories.ts`, not a shared file under `tests/support`), so each case shows its own dependencies.
