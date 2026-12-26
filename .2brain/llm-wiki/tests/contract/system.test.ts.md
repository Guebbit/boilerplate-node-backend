---
source: tests/contract/system.test.ts
source_sha256: 92037b181362b4497b2462719f90de75b77cafffd0f4c9a81a02c3ac45e18be6
context_sha256: 4bc36d1d4f880e7b71bfbb05044ae7bc1046d1ecd15f9d08d9117f02cc0b444c
generated_at: 2026-12-25T00:42:27.976647+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/system.test.ts

## Purpose
Contract tests for the system routes (`/`, `/livez`, `/readyz`, and the well-known security contact route) and the shared 404 error document. Each test calls the app through the shared test API helper and checks status, content type and body against the documented contract. The header comment says `GET /` is declared as `HealthPing`.

## Key elements
- `setupTestDb()`: called once at module level to prepare the test database.
- `GET /`: expects 200 and `body.status === 'ok'`.
- `GET /livez`: expects 200 with an empty body.
- `GET /readyz`: a single test that expects 503 while booting, calls `markServerListening()`, then expects 200. Both responses have empty bodies.
- `GET /.well-known/security.txt` (an HTTP route, not a file): three cases.
  - Configured with a contact and a future expiry: 200, `text/plain; charset=utf-8`, with `Contact:` and a normalized `Expires:` line (`2099-01-01T00:00:00.000Z`).
  - Contact set but `Expires` in the past (2020): 404.
  - Nothing configured: 404.
  - An `afterEach` resets `NODE_SECURITY_CONTACT` and `NODE_SECURITY_EXPIRES` to `undefined`.
- `error envelopes`: an unmatched route returns 404 with `application/problem+json`. The body matches `{ type: 'about:blank', title: 'Not Found', status: 404 }` and has an `errors` array.

## Relationships
- `@tests/contract` (`tests/support/contract.ts`): imported for its side effects only, so the contract checks apply to these tests.
- `tests/support/api.ts`: provides `api()`, used for every request.
- `tests/support/setup-test-db.ts`: provides `setupTestDb()`.
- `tests/support/environment.ts`: provides `setEnvironment()`, which sets or clears the security contact env vars.
- `src/infrastructure/runtime/readiness.ts`: provides `markServerListening()`, which moves the readiness phase from booting to ready.

## Notes
- The readiness phase only moves forward, and `src/app.ts`'s auto-start never fires under `NODE_ENV=test`. The process therefore starts in "booting", and the 503 and 200 checks are deliberately one test. Splitting them would pass only in file order.
- Because readiness is process-wide state, any `/readyz` test placed after `markServerListening()` in the same file would see "ready".
- The security contact tests rely on the `afterEach` cleanup to keep env vars from leaking between cases.
