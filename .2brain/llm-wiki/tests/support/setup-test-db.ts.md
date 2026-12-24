---
source: tests/support/setup-test-db.ts
source_sha256: cd547ce09227c1d3d6d0222c6a9b617a93b06c77b1d1da11b6eb646c3f77cd11
context_sha256: 9524eacb02b322a02e90c0eb6563a6a749a2cf668d8bc91c75b5866760fc707a
generated_at: 2026-12-24T23:39:00.912724+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/setup-test-db.ts

## Purpose
Provides `setupTestDb`, a single call that wires the Mongo lifecycle into any test suite that touches the database. Each test file gets its own database on the run's shared in-memory mongod, and that database is empty at the start of every `it()`. Cases can therefore assert absolute counts.

## Key elements
- `setupTestDb()` is the only export. It registers four Jest hooks:
  - `beforeAll(connect)` connects to the database.
  - `afterEach(settleOutboxNudges)` drains background outbox relay work after each test.
  - `afterAll(() => settleOutboxNudges().then(disconnect))` drains once more, then disconnects.
  - `beforeEach(clearAll)` wipes the database before every test.

## Relationships
- It imports `connect`, `disconnect` and `clearAll` from `./database` (`tests/support/database`). These do the actual connection and cleanup work.
- It imports `settleOutboxNudges` from `@kernel/outbox` (`src/kernel/outbox.ts`). That function waits for the background relay pass started by event-announcing writes.
- Test suites call it at the top level of the file. The graph lists these callers:
  - Module integration tests: admin-key, and the notes `capabilities`, `service` and `sitemap` suites.
  - Contract tests: the tests in `tests/contract/` (authorization, config, etag-on-every-answer-core, idempotency, request, system, unknown-query-params, write-methods).

## Notes
- Call it at the top level of a test file, not inside a `describe`. Inside a `describe`, the hooks only wrap that block.
- The wipe runs per test, not per file, to prevent order dependence. A suite that leaves rows behind would pass in the order written, then fail when a new case is added above it or an `it.only` is used.
- The `afterEach` drain is declared before the file's own `afterEach` hooks on purpose. jest-circus runs `afterEach` in declaration order, so the drain finishes before the file unregisters its listeners.
- The drain matters because a leftover relay pass could write into the next test's wiped database, outlive the file's `resetDomainEvents`, or touch the client after `disconnect`.
- It seeds no data. Tests create what they need through a module's `factories.ts` (for example `src/modules/notes/factories.ts`), so each case's dependencies are visible in the case itself.
