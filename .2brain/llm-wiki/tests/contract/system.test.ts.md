---
source: tests/contract/system.test.ts
generated_at: 2026-12-14T12:51:40.667421+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/system.test.ts

## Purpose
Contract tests for the system routes (`/`, `/livez`, `/readyz`, and the well-known security contact route) and the shared 404 error document. They check the HTTP status, content type and body shape each route promises. `GET /` is documented as returning `{ status: 'ok' }`, declared as `HealthPing`.

## Key elements
- `setupTestDb()`: called once at module level to prepare the test database.
- `GET /`: expects 200 and `body.status === 'ok'`.
- `GET /livez`: expects 200 with an empty body.
- `GET /readyz`: a single case that expects 503 while booting. It then calls `markServerListening()` and expects 200.
- `GET /.well-known/security.txt` (an HTTP route, not a repository file): three cases.
  - **Configured:** returns 200 with `text/plain; charset=utf-8`. The body contains `Contact:` and a normalized `Expires:` line (`2099-01-01T00:00:00.000Z`).
  - **Expired:** returns 404 when `Expires` is in the past, even though a contact is set.
  - **Unconfigured:** returns 404.
  - An `afterEach` clears `NODE_SECURITY_CONTACT` and `NODE_SECURITY_EXPIRES`.
- `error envelopes`: an unmatched route returns 404 with `application/problem+json`. The body matches `{ type: 'about:blank', title: 'Not Found', status: 404 }` and has an `errors` array.

## Relationships
- `@tests/contract` (`tests/support/contract.ts`): imported for its side effects, which presumably set up contract validation. The file does not show how.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`.
- `tests/support/api.ts`: provides `api()`, the request helper used for every call.
- `tests/support/environment.ts`: provides `setEnvironment`, used to set and unset the `NODE_SECURITY_CONTACT` and `NODE_SECURITY_EXPIRES` variables.
- `src/infrastructure/runtime/readiness.ts`: provides `markServerListening`, which moves the readiness phase from booting to ready.

## Notes
- The readiness phase only moves forward. `src/app.ts` auto-start never fires under `NODE_ENV=test`, so the process starts in "booting". The booting and ready checks therefore live in one test, because separate cases would pass only in file order.
- The security contact route tests rely on the `afterEach` cleanup to avoid leaking configuration between cases. The unconfigured case depends on that reset.
