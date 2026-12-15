---
source: tests/support/setup-test-db.ts
generated_at: 2026-12-14T13:31:52.606820+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/setup-test-db.ts

## Purpose
Provides a single call, `setupTestDb()`, that gives a Jest suite a clean MongoDB lifecycle. Each test file gets its own database on the run's shared in-memory mongod. The database is empty at the start of every `it()`, and background outbox work is drained so it can't leak across tests or files.

## Key elements
- `setupTestDb()` is the only export. It registers four Jest hooks:
  - `beforeAll(connect)` connects to the database.
  - `afterEach(settleOutboxNudges)` waits for any in-flight outbox relay pass to finish.
  - `afterAll(() => settleOutboxNudges().then(disconnect))` settles the outbox one last time, then disconnects.
  - `beforeEach(clearAll)` wipes the database before every test.

## Relationships
- Imports `connect`, `disconnect` and `clearAll` from `./database` (the sibling module in `tests/support`) for the actual connection and wipe operations.
- Imports `settleOutboxNudges` from `@kernel/outbox` (`src/kernel/outbox.ts`). That function waits for the background relay passes that listeners run in after a write announces an event.
- It is called from the account module's contract tests: `account-view`, `api`, `code-delivery`, `lifecycle`, `login-paths`, `oauth`, `reauth`, `session-view` and `two-factor`.
- It is called from the integration tests `access.test.ts`, `auth-events.test.ts`, `auth-hardening.test.ts`, `auth-races.test.ts` and `auth-storage.test.ts`.

## Notes
- Call it once at the top level of a test file, not inside a `describe`. Otherwise the hooks only wrap that block.
- The wipe runs per test, not per file, so tests don't depend on order. Cases can assert absolute counts, and `it.only` or a new case above an existing one won't break a suite.
- The `afterEach` drain is declared before any hooks the test file adds. jest-circus runs `afterEach` hooks in declaration order, so the drain runs before the file's own `afterEach` unregisters listeners. Without the drain, a relay pass could write into the next test's wiped database, outlive `resetDomainEvents`, or touch the client after `disconnect`.
- It seeds no data. Tests create what they need through a module's own `tests/factories.ts`, so each case's dependencies are visible in the case itself.
