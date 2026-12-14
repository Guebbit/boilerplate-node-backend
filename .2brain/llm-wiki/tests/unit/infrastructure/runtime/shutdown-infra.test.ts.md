---
source: tests/unit/infrastructure/runtime/shutdown-infra.test.ts
source_sha256: 34c69a00d6aa749e13a41534740fd559e3ca6cc48390de138b030d9e9a91d78f
context_sha256: 75086bac399a62607ee979ba3e6e8da97c43c67fc519fb2a43a5dd38aaf82372
generated_at: 2026-12-14T09:14:09.238192+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/runtime/shutdown-infra.test.ts

## Purpose
Unit tests for `shutdownInfra`, verifying the order in which stores and background work close during shutdown. Every adapter is stubbed, so the tests check only the sequence of calls. A real adapter would obscure that.

## Key elements
- **`calls: string[]`**: Per-test log, reset in `beforeEach`. Each watched stub pushes a label to it so tests can assert order.
- **`beforeEach` stubs**: `stopQueue` pushes `'queue stopped'` and `stopDatabase` pushes `'database stopped'`. Both resolve immediately.
- **Module mocks (`jest.mock`)**: Stub the queue, database, cache (`stopCache`), idempotency (`settleIdempotencyMarks`, resolves by default), limits-redis (`stopLimitsRedis`), i18n (`stopLocaleOverrideRefresh`), analytics (`shutdownAnalytics`) and OTel SDK (`shutdownTracing`) modules.
- **Test: in-flight work first**: `shutdownInfra(undefined, settleInFlight)` must finish the settle callback before the queue and database close. The order is `in-flight settled`, `queue stopped`, `database stopped`. The callback receives a numeric argument.
- **Test: modules settle**: `shutdownInfra(undefined, undefined, settleModules)` must finish the modules callback before the queue closes. The callback is called with `serverConfig().NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS * SHUTDOWN_SHARES.modules`.
- **Test: idempotency marks**: `settleIdempotencyMarks` must run before the queue and database close. The order is `marks settled`, `queue stopped`, `database stopped`.
- **Test: nothing to settle**: A bare `shutdownInfra()` closes only the queue, then the database.

## Relationships
- **`server-lifecycle.ts`**: Provides the code under test, `shutdownInfra` and `SHUTDOWN_SHARES`.
- **`config.ts`**: `serverConfig()` supplies `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS`, which is used to compute the expected modules budget.
- **`queue.ts`**: `stopQueue` is mocked and observed as the first store to close.
- **`database.ts`**: `stopDatabase` is mocked and observed as the last store to close.
- **`idempotency.ts`**: `settleIdempotencyMarks` is mocked. One test overrides it once to record its position in the order.

## Notes
- The first argument to `shutdownInfra` is passed as `undefined` in the settle-callback tests. Its meaning is not visible in this file.
- The cache, limits-redis, i18n, analytics and tracing stubs are never asserted on. They exist only so the real modules are not loaded.
- The modules test checks the exact budget value (timeout × `SHARES.modules`). The in-flight test checks only that a number was passed.
