---
source: tests/integration/app-health.test.ts
generated_at: 2026-12-14T13:05:59.713982+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/app-health.test.ts

## Purpose
Integration tests for the root route `/` and the observability/health routes (`/livez`, `/readyz`). They drive the real application from `src/app.ts` through the shared supertest harness instead of a privately assembled express app, so the tests run against the actual middleware stack. Redis is not started. A database is, because `/observability/events` authenticates with an admin session cookie that needs a user.

## Key elements
- **`setupTestDb()`**: called at module level to provision the test database.
- **`describe('System routes')`**:
  - `GET /` returns 200, an `x-request-id` header and `body.status === 'ok'`.
  - An unknown route returns 404.
  - A client-supplied `x-request-id` is not adopted. The response carries a service-generated id, and the access log entry has both `requestId` and `clientRequestId`.
  - With `NODE_TRUSTED_INGRESS=true`, the client's request id is adopted.
  - A malformed id (`not-a-uuid`) is replaced by a UUID-shaped id, which guards against log injection.
- **`describe('GET /livez and GET /readyz ...')`**: a single sequential test of the process lifecycle.
  - `/readyz` returns 503 with an empty body while booting.
  - After `markServerListening()`, `/readyz` returns 200 with an empty body.
  - After `markServerDraining()`, `/readyz` returns 503.
  - `/livez` returns 200 with an empty body both while booting and while draining.

## Relationships
- `tests/support/api.ts`: provides `api()`, the supertest client for the real app.
- `tests/support/setup-test-db.ts`: provides `setupTestDb()`.
- `tests/support/environment.ts`: provides `setEnvironment()`, used to set `NODE_TRUSTED_INGRESS`.
- `src/infrastructure/runtime/readiness.ts`: `markServerListening` and `markServerDraining` move the readiness phase that `/readyz` reports.
- `src/infrastructure/adapters/logger.ts`: the `logger` export is spied on (`jest.spyOn(logger, 'log')`, implementation mocked) to inspect the access-log metadata. The spy is restored afterwards.

## Notes
- The readiness phase only moves forward. `src/app.ts`'s auto-start is skipped under `NODE_ENV=test`, so the process starts in "booting". The whole lifecycle is one test because separate cases would pass only in file order, and the suite can run shuffled.
- The malformed-id test uses a plain non-UUID string. Node's http client already rejects literal CR/LF in header values.
- The request-id behavior is defined in `request-context.ts`, which the test comments reference but which is not imported here.
- The file header mentions `/observability/events`, but no test in this file exercises it.
