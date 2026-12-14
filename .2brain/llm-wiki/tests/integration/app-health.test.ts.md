---
source: tests/integration/app-health.test.ts
source_sha256: 22012877441ca8f0c1f0f7d99fbdeded974c0b8137e398353a59532aaf8cf78c
context_sha256: 2ceafed824e6c0b67629366d8d3affcb44ee5df442027acd56abd00c8cc3e5ab
generated_at: 2026-12-14T08:35:40.760496+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/app-health.test.ts

## Purpose
Integration tests for the system routes: `/`, `/livez`, `/readyz`, and request-id handling. They drive the real application from `src/app.ts` through the shared supertest harness rather than a privately assembled express app, so the tests exercise the actual middleware stack. Redis is not started. A database is, because `/observability/events` authenticates with an admin session cookie that needs a user.

## Key elements
- `setupTestDb()` — called at module level to provision the test database.
- `describe('System routes')` — covers:
  - `GET /` returns 200, an `x-request-id` header and `body.status === 'ok'`.
  - Unknown routes return 404.
  - The service answers with its own request id. A client-supplied `x-request-id` is logged beside it as `clientRequestId` and not adopted.
  - With `NODE_TRUSTED_INGRESS=true`, the client's request id is adopted.
  - A malformed `x-request-id` (e.g. `not-a-uuid`) is replaced by a generated UUID-shaped id.
- `describe('GET /livez and GET /readyz across the process lifecycle')` — a single test that walks the lifecycle:
  - `/readyz` returns 503 while booting, then 200 after `markServerListening()`, then 503 after `markServerDraining()`.
  - `/livez` returns 200 with an empty body throughout, including while booting and draining.
  - `/readyz` bodies are empty (`text === ''`, `body` equals `{}` in the booting case).

## Relationships
- `@tests/api` (`tests/support/api.ts`) — `api()` supplies the supertest client for the real app.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`) — `setupTestDb()` sets up the database.
- `@tests/environment` (`tests/support/environment.ts`) — `setEnvironment()` sets `NODE_TRUSTED_INGRESS` for the trusted-ingress test.
- `@infrastructure/runtime/readiness` (`src/infrastructure/runtime/readiness.ts`) — `markServerListening` and `markServerDraining` move the process phase that `/readyz` reports.
- `@infrastructure/adapters/logger` (`src/infrastructure/adapters/logger.ts`) — the `logger` export is spied on (with a mock implementation) to inspect the access-log entry for `GET /`.

## Notes
- The readiness phase only moves forward, and the `src/app.ts` auto-start is skipped under `NODE_ENV=test`, so the process starts in "booting". The lifecycle is one test on purpose: separate cases would pass only in file order, and the suite also runs shuffled.
- The access-log assertion finds the log call whose message starts with `GET /`, reads the metadata from argument index 2, and restores the spy with `mockRestore()` before asserting.
- The malformed-id test uses a non-UUID string because Node's http client already refuses a literal CR/LF in a header value. The shape check is what closes the log-injection gap for values a client can actually send.
- The file does not reset the environment itself after the `setEnvironment({ NODE_TRUSTED_INGRESS: 'true' })` call. Any cleanup would have to come from the support helpers, which are not visible here.
