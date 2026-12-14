---
source: tests/contract/system.test.ts
source_sha256: 92037b181362b4497b2462719f90de75b77cafffd0f4c9a81a02c3ac45e18be6
context_sha256: 4bc36d1d4f880e7b71bfbb05044ae7bc1046d1ecd15f9d08d9117f02cc0b444c
generated_at: 2026-12-14T08:25:21.733212+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/system.test.ts

## Purpose
Contract tests for the system routes (`/`, `/livez`, `/readyz`, `/.well-known/security.txt`) and the shared 404 error document. It checks that each route's status, content type and body match what the API declares. For example, `GET /` returns `{ status: 'ok' }`, declared as `HealthPing`.

## Key elements
- `setupTestDb()`: called once at module level to prepare the test database.
- `GET /` test: expects 200 and `body.status === 'ok'`.
- `GET /livez` test: expects 200.
- `GET /readyz` test: a single case that first expects 503 (booting), then calls `markServerListening()` and expects 200.
- `GET /.well-known/security.txt` tests:
  - Configured: expects 200, `text/plain` with `charset=utf-8`, and a body containing `Contact: ...` and a normalized `Expires: 2099-01-01T00:00:00.000Z`.
  - Expired `Expires` (2020) with a contact set: expects 404.
  - Unconfigured: expects 404.
  - An `afterEach` resets `NODE_SECURITY_CONTACT` and `NODE_SECURITY_EXPIRES` to `undefined`.
- `error envelopes` test: an unmatched route returns 404 with `application/problem+json`. The body matches `{ type: 'about:blank', title: 'Not Found', status: 404 }` and has an `errors` array.

## Relationships
- `@tests/contract` (`tests/support/contract.ts`): imported for its side effects only. This is presumably where the contract checking is set up.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`.
- `tests/support/api.ts`: provides `api()`, the helper used to issue HTTP requests in every test.
- `tests/support/environment.ts`: provides `setEnvironment`, used to set and clear the `NODE_SECURITY_CONTACT` and `NODE_SECURITY_EXPIRES` env vars.
- `src/infrastructure/runtime/readiness.ts`: provides `markServerListening`, which moves the server from booting to ready for the `/readyz` test.

## Notes
- The readiness phase only moves forward. `src/app.ts`'s auto-start does not fire under `NODE_ENV=test`, so the process starts in "booting". That is why the booting and ready checks share one test, since separate cases would pass only in file order.
- security.txt is served only when it is configured and its `Expires` is in the future.
- Both the `/livez` and `/readyz` tests expect empty bodies, but the `/readyz` test does not assert it. The title says "empty body both times".
