---
source: tests/support/setup-test-db.ts
source_sha256: cd547ce09227c1d3d6d0222c6a9b617a93b06c77b1d1da11b6eb646c3f77cd11
context_sha256: 6a0994444683b1d4ac66a5c5d1083f23461187869cad04a66815d5fbbe454eb4
generated_at: 2026-12-29T06:45:36.606432+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/setup-test-db.ts

## Purpose
Provides a single `setupTestDb()` helper that wires the Mongo database lifecycle into any Jest suite that touches the database. It gives each test file its own database on the run's shared in-memory mongod. That database is empty at the start of every `it()`, so tests can assert absolute counts and don't depend on test order.

## Key elements
- `setupTestDb()` is the only export. It registers four Jest hooks:
  - `beforeAll(connect)` connects to the database.
  - `beforeEach(clearAll)` wipes the database before each test.
  - `afterEach(settleOutboxNudges)` drains background outbox relay work after each test.
  - `afterAll(() => settleOutboxNudges().then(disconnect))` drains once more, then disconnects.

## Relationships
- `./database` supplies `connect`, `disconnect` and `clearAll`, which the hooks call.
- `@kernel/outbox` (`src/kernel/outbox.ts`) supplies `settleOutboxNudges`. A write that announces an event starts a background relay pass that runs listeners, and this function waits for those passes to finish.
- The account contract tests, the account integration tests (`auth-events`, `auth-hardening`, `auth-races`, `auth-storage`) and `access.test.ts` call `setupTestDb()` at the top level of their files.

## Notes
- Call it at the top level of a test file, not inside a `describe`. Otherwise the hooks only wrap that block.
- It seeds no data. Tests create what they need through a module's `tests/factories.ts`.
- The drain `afterEach` is declared before the hook that wipes data (`beforeEach`) and before any `afterEach` in the calling file. jest-circus runs `afterEach` hooks in declaration order, so the drain finishes before the file's own `afterEach` unregisters listeners.
- Without the drain, a background relay could write into the next test's wiped database. It could also outlive the file's `resetDomainEvents`, or touch the client after `disconnect`.
- Wiping per test rather than per file is deliberate. A per-file wipe makes suites pass only in their written order, and they then fail when a case is added above or `it.only` is used. The per-collection `deleteMany` is cheap on an in-memory server.
