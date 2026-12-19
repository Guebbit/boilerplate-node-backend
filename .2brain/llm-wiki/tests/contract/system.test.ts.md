---
source: tests/contract/system.test.ts
generated_at: 2026-12-19T06:28:32.211145+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/system.test.ts

## Purpose
Contract tests for the system routes (`/`, `/livez`, `/readyz`, and the well-known security contact route) and the shared 404 error document. Each test calls the app through the test API helper and asserts the status, content type and body shape.

## Key elements
- `setupTestDb()`: called once at module level to prepare the test database.
- `describe('GET /')`: expects 200 and `body.status === 'ok'`. The header comment calls this shape `HealthPing`.
- `describe('GET /livez')`: expects 200 with an empty body.
- `describe('GET /readyz')`: a single case that expects 503 while booting, calls `markServerListening()`, then expects 200.
- `describe('GET /.well-known/security.txt')` (an HTTP route, not a repository file):
  - When `NODE_SECURITY_CONTACT` and a future `NODE_SECURITY_EXPIRES` are set, it returns 200 with `text/plain; charset=utf-8`. The body contains the `Contact:` line and `Expires:` normalized to `2099-01-01T00:00:00.000Z`.
  - It returns 404 when `Expires` is in the past, even if a contact is set.
  - It returns 404 when nothing is configured.
  - An `afterEach` resets both env vars to `undefined`.
- `describe('error envelopes')`: an unmatched route returns 404 as `application/problem+json`. The body matches `{ type: 'about:blank', title: 'Not Found', status: 404 }` and has an `errors` array.

## Relationships
- `@tests/contract` (`tests/support/contract.ts`): imported for its side effects only. It presumably sets up contract validation, but this file doesn't show that.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`.
- `tests/support/api.ts`: provides `api()`, which issues the requests.
- `tests/support/environment.ts`: provides `setEnvironment()`, used to set and clear the security contact env vars.
- `src/infrastructure/runtime/readiness.ts`: provides `markServerListening()`, which moves the readiness phase from booting to ready.

## Notes
- The `/readyz` booting and ready checks must stay in one test. `src/app.ts` doesn't auto-start under `NODE_ENV=test`, so the process starts in "booting". The phase only moves forward, so separate cases would pass only in file order.
- The security contact tests reset their env vars in `afterEach`, which keeps the "unconfigured" 404 case independent of the others.
