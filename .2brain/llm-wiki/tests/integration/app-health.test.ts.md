---
source: tests/integration/app-health.test.ts
source_sha256: ad6cc01f7b2615edd9a3c56238a79f1a4a73dc9129f92a0761be13908cf692de
context_sha256: 2ceafed824e6c0b67629366d8d3affcb44ee5df442027acd56abd00c8cc3e5ab
generated_at: 2026-12-25T00:46:41.778490+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/app-health.test.ts

## Purpose
Integration tests for the root route `/` and the `/observability/*` routes, plus the `/livez` and `/readyz` probes. The tests drive the real application from `src/app.ts` through the shared supertest harness. They never use a privately assembled express app, which could pass against a middleware stack the real app doesn't have. Redis is not started. A database is, because `/observability/events` authenticates with an admin session cookie and a session needs a user.

## Key elements
- **`setupTestDb()`**: called at module level to provision the database for the suite.
- **`describe('System routes')`**: covers `GET /` and request-id handling:
  - `GET /` returns 200, a truthy `x-request-id` header, and `body.status === 'ok'`.
  - A client-supplied `x-request-id` is not adopted by default. The response carries the service's own id. The access log entry (found by spying on the `logger` for a message starting with `GET /`) records `requestId` and, beside it, `clientRequestId`.
  - With `NODE_TRUSTED_INGRESS=true`, the client's id is echoed back unchanged.
  - A malformed id (`not-a-uuid`) is replaced with a generated UUID-shaped value rather than reflected.
- **`describe('GET /livez and GET /readyz across the process lifecycle')`**: a single sequential test that walks the readiness phases:
  - `/readyz` returns 503 with an empty body while booting. `/livez` returns 200 with an empty body.
  - After `markServerListening()`, `/readyz` returns 200 with an empty body.
  - After `markServerDraining()`, `/readyz` returns 503 and `/livez` still returns 200.

## Relationships
- `tests/support/api.ts`: provides `api()`, the supertest client used for every request.
- `tests/support/setup-test-db.ts`: provides `setupTestDb()`, which sets up the database.
- `tests/support/environment.ts`: provides `setEnvironment()`, used to set `NODE_TRUSTED_INGRESS` for the trusted-ingress case.
- `src/infrastructure/runtime/readiness.ts`: `markServerListening` and `markServerDraining` move the readiness phase that `/readyz` reports.
- `src/infrastructure/adapters/logger.ts`: the exported `logger` is spied on and mocked to capture the access-log entry and check its request-id fields.

## Notes
- The readiness phase only moves forward, and `src/app.ts`'s auto-start is skipped under `NODE_ENV=test`, so the process starts in "booting". The whole lifecycle is one test on purpose. Separate cases would pass only in file order, and the suite also runs shuffled.
- The malformed-id test uses a plain non-UUID string. Node's http client already rejects literal CR/LF in header values. The UUID shape check is what closes the log-injection gap for values a client can actually send.
- The logger spy is restored with `mockRestore()` right after the request.
- The request-id behavior is described in `request-context.ts`, which this file references but does not import.
