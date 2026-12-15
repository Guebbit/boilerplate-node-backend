---
source: src/modules/observability/tests/contract/api.contract.test.ts
source_sha256: 5a4454ac8086a5145d7fff78fa3368f6d69413be7058d16f85f8bc647d45f14a
context_sha256: 773e563fd21cb0e9d4195daa24b0c87cfcaceed97d4617fa01694ac16b19ed5a
generated_at: 2026-12-14T12:11:42.912966+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/tests/contract/api.contract.test.ts

## Purpose
Contract tests for the `/observability` module's HTTP API. The three JSON endpoints (health, metrics overview, audit page) build their responses by hand rather than through a shared serializer, so their shapes can drift from the spec unnoticed. These tests pin the shapes. They also check each route's 401/403 refusal bodies. `GET /events` is an endless SSE stream and is read only up to its first event. `stream.test.ts` covers what the frames contain.

## Key elements
- **`pollUntilAudited(bearer, query)`**: polls `GET /observability/audit` through `eventually` until `items` is non-empty, then reads it once more. This is needed because the audit-logs sink is fire-and-forget by design. `record()` returns `void` and swallows its own failures, so there is nothing to await.
- **`describe('GET /observability/health')`**: checks these cases:
  - A 200 for an operator.
  - `dependencies.database.status` is `'ready'`, and `connection.readyState` is 1.
  - Database, cache and queue all use the vocabulary `ready`, `connecting`, `unavailable` or `disabled`. The top-level `status` must be `'ok'` only if every dependency is `ready` or `disabled`, and `'degraded'` otherwise. The test deliberately does not assert which value each dependency reports, because that depends on the local `.env`.
  - `telemetry.analytics` has a string `provider` and a boolean `configured`.
  - `queues` is an empty array, since RabbitMQ is disabled in the test environment.
  - A seeded `leaseModel` document shows up in `jobs` with its `lastSuccessAt` (as an ISO string) and `lastError`.
  - Seeded `outboxEventModel` rows (one pending, two dead) give `outbox` equal to `{ pending: 1, dead: 2 }`. The pending row's `nextAttemptAt` is an hour ahead, so a running relay cannot pick it up.
- **`describe('GET /observability/metrics/overview')`**: checks these cases:
  - A 200 for an operator.
  - `http.totalRequests` is a number.
  - `auth.loginSuccess` is greater than 0, because the suite has signed in.
  - A nested `describe` on "the totals other modules add". It derives the declared figure keys from `resolveFigures(enabledModules)`, expects `figures` to list them in order (or be absent if none are declared), and expects no `business` block. A figure that rejects is answered as `{ key: 'broken.total' }` alone, and the endpoint still returns 200. An `afterEach` restores the real figures with `setFigures`.
- The visible portion of the file ends partway through the overview tests.

## Relationships
- **`@tests/*` support** (`tests/support/api.ts`, `contract.ts`, `cookies.ts`, `eventually.ts`, `http.ts`): provide `api()`, `authenticateAs`, `loginCompleting`, `setCookie`, `eventually` and the contract setup import. `setupTestDb()` is called at the top of the file. `loginCompleting`, `setCookie`, `createUser`, `createAdminUser`, `PLAIN_PASSWORD`, `auditLogService` and `IncomingMessage` are imported, but the visible part of the file doesn't use them. They are presumably for the refusal, audit and SSE cases further down.
- **`src/modules/users/tests/factories.ts`**: supplies the user factories and `PLAIN_PASSWORD`.
- **`src/infrastructure/runtime/database.ts`**: `connection` is used to assert the live Mongo ready state.
- **`src/infrastructure/persistence/lease.ts`**: `leaseModel` is used to seed lease documents for the `jobs` field.
- **`src/kernel/outbox.ts`**: `outboxEventModel` is used to seed outbox rows for the `outbox` counts.
- **`src/kernel/registry.ts`**: `resolveFigures` computes the declared figures and builds a broken one.
- **`src/modules.ts`**: `enabledModules` is the module list passed to `resolveFigures`.
- **`src/modules/observability/services/figures.ts`**: `setFigures` swaps the figures the overview serves, and resets them after each test.
- **`src/modules/audit-logs`** (`index.ts`, `service.ts`): `auditLogService` is imported for the audit-page tests.
- **`src/infrastructure/config/store.ts`**: `currentEnvironment` is imported but not used in the visible part of the file.

## Notes
- Cases that need a controlled state belong in other files: `dependency-health.test.ts` pins the status mapping, `queue.test.ts` covers non-empty `queues` with a mocked broker, and `stream.test.ts` covers SSE frame contents.
- The seeded lease and outbox cases exist because the other cases hit empty collections. A hard-coded `[]` or `{ pending: 0, dead: 0 }` would pass those.
- Tests that depend on the environment avoid asserting specific dependency states, so the suite doesn't need a reachable Redis or RabbitMQ.
