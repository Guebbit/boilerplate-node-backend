---
source: tests/unit/infrastructure/runtime/shutdown-infra.test.ts
source_sha256: 34c69a00d6aa749e13a41534740fd559e3ca6cc48390de138b030d9e9a91d78f
context_sha256: 75086bac399a62607ee979ba3e6e8da97c43c67fc519fb2a43a5dd38aaf82372
generated_at: 2026-12-14T13:58:04.746498+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/runtime/shutdown-infra.test.ts

## Purpose
Unit tests for `shutdownInfra`, checking the order in which infrastructure stores close during graceful shutdown. Every adapter is stubbed, so the tests assert only the call sequence. A real adapter could hide ordering bugs.

## Key elements
- **Module mocks**: `jest.mock` stubs for the queue, database, cache, idempotency middleware, limits-redis, i18n, analytics and OTel SDK modules. `stopQueue` and `stopDatabase` are the only ones that record into the `calls` array. `settleIdempotencyMarks` is a stub that resolves immediately.
- **`calls`**: a `string[]` reset in `beforeEach`. `stopQueue` pushes `'queue stopped'` and `stopDatabase` pushes `'database stopped'`.
- **Test cases** in `describe('shutdownInfra')`:
  - The caller's in-flight settle callback (2nd argument) finishes before the queue and database close. It is called with a numeric budget.
  - The modules' settle callback (3rd argument) finishes before the queue closes. It is called with `serverConfig().NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS * SHUTDOWN_SHARES.modules`.
  - Pending idempotency done-marks (`settleIdempotencyMarks`) settle before the queue and database close.
  - With no settle callbacks, the order is just `queue stopped`, then `database stopped`.

## Relationships
- Imports `shutdownInfra` and `SHUTDOWN_SHARES` from `src/infrastructure/runtime/server-lifecycle.ts`, the unit under test.
- Reads `serverConfig()` from `src/infrastructure/runtime/config.ts` to compute the expected modules budget.
- Mocks `stopQueue` (`src/infrastructure/adapters/queue.ts`) and `stopDatabase` (`src/infrastructure/runtime/database.ts`) to record close order.
- Mocks `settleIdempotencyMarks` (`src/infrastructure/http/middlewares/idempotency.ts`), so tests can check that marks settle before the stores close.

## Notes
- The cache, limits-redis, i18n, analytics and tracing stubs are bare `jest.fn()`s. They are mocked so `shutdownInfra` can call them, but the tests don't assert their order.
- The first test's in-flight settle callback takes a numeric budget, but the test only checks `expect.any(Number)`. Only the modules test checks the exact value.
