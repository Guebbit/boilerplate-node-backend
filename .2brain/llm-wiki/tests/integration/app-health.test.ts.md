---
source: tests/integration/app-health.test.ts
source_sha256: ad6cc01f7b2615edd9a3c56238a79f1a4a73dc9129f92a0761be13908cf692de
context_sha256: 2ceafed824e6c0b67629366d8d3affcb44ee5df442027acd56abd00c8cc3e5ab
generated_at: 2026-12-24T23:36:39.409508+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/app-health.test.ts

## Purpose
Integration tests for the root route `/` and the observability/health routes (`/livez`, `/readyz`). They drive the real application from `src/app.ts` through the shared supertest harness, not a privately built express app, so the tests run against the actual middleware stack. Redis is not started. A database is, because `/observability/events` authenticates with an admin session cookie and a session needs a user.

## Key elements
- **`setupTestDb()`**: called at module level to provision the database for the suite.
- **`describe('System routes')`**:
  - `GET /` returns 200, an `x-request-id` header and `body.status === 'ok'`.
  - By default the service answers with its own request id. A client-supplied `x-request-id` is not adopted. It is logged beside the service's id as `clientRequestId`. The test spies on `logger.log` and inspects the `GET /` access-log entry.
  - With `NODE_TRUSTED_INGRESS=true` (set via `setEnvironment`), the client's request id is adopted and echoed back.
  - A malformed `x-request-id` (`not-a-uuid`) is replaced with a generated UUID-shaped value instead of being reflected.
- **`describe('GET /livez and GET /readyz across the process lifecycle')`**: one sequential test walks the whole lifecycle:
  - `/readyz` returns 503 while booting, 200 after `markServerListening()` and 503 after `markServerDraining()`.
  - `/livez` returns 200 in every phase.
  - All of these responses have empty bodies and empty text.

## Relationships
- `tests/support/api.ts`: provides `api()`, the supertest client against the real app.
- `tests/support/setup-test-db.ts`: provides `setupTestDb()`.
- `tests/support/environment.ts`: provides `setEnvironment()`, used to turn on `NODE_TRUSTED_INGRESS`.
- `src/infrastructure/runtime/readiness.ts`: `markServerListening` and `markServerDraining` move the readiness phase that `/readyz` reports.
- `src/infrastructure/adapters/logger.ts`: the `logger` singleton has its `log` method spied on to capture the access log entry.

## Notes
- The readiness phase only moves forward, and `src/app.ts`'s auto-start is skipped under `NODE_ENV=test`, so the process starts in "booting". The lifecycle is one test on purpose: separate cases would pass only in file order, and the suite also runs shuffled.
- The malformed-id test uses a plain non-UUID string. Node's http client already rejects literal CR/LF in header values. The UUID shape check is what blocks log injection from values a client can actually send.
- Request-id handling is defined in `request-context.ts`, which this file references but does not import.
- The `logger.log` spy is restored inline with `mockRestore()`, so it won't leak into other tests.
