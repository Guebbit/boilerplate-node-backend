---
source: tests/integration/app-health.test.ts
source_sha256: 22012877441ca8f0c1f0f7d99fbdeded974c0b8137e398353a59532aaf8cf78c
context_sha256: 2ceafed824e6c0b67629366d8d3affcb44ee5df442027acd56abd00c8cc3e5ab
generated_at: 2026-12-19T06:30:24.872169+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/app-health.test.ts

## Purpose
Integration tests for the root route `/` and the observability and health endpoints (`/livez`, `/readyz`). They drive the real application from `src/app.ts` through the shared supertest harness rather than a privately assembled express app, so the tests exercise the actual middleware stack. Redis is not started. A database is, because `/observability/events` authenticates with an admin session cookie that needs a user.

## Key elements
- `setupTestDb()`: called at module level to provision the database for the suite.
- `describe('System routes')`:
  - `GET /` returns 200, an `x-request-id` header, and `body.status === 'ok'`.
  - An unknown route returns 404.
  - Request-id handling:
    - By default the service answers with its own id and logs the client's id beside it as `clientRequestId`. The test spies on the logger's `log` method and inspects the `GET /` access-log entry.
    - With `NODE_TRUSTED_INGRESS=true` (set via `setEnvironment`), the client's id is adopted.
    - A malformed `x-request-id` such as `not-a-uuid` is replaced with a generated UUID-shaped value.
- `describe('GET /livez and GET /readyz across the process lifecycle')`: one sequential test walks the readiness phases.
  - Before any call, `/readyz` returns 503 with an empty body, and `/livez` returns 200 with empty text.
  - After `markServerListening()`, `/readyz` returns 200 with empty text.
  - After `markServerDraining()`, `/readyz` returns 503 and `/livez` still returns 200.

## Relationships
- `tests/support/api.ts`: provides `api()`, the supertest client against the real app.
- `tests/support/setup-test-db.ts`: provides `setupTestDb()`.
- `tests/support/environment.ts`: provides `setEnvironment()`, used to turn on `NODE_TRUSTED_INGRESS`.
- `src/infrastructure/runtime/readiness.ts`: `markServerListening` and `markServerDraining` are called directly to move the readiness phase.
- `src/infrastructure/adapters/logger.ts`: exports the `logger` object, which the request-id test spies on (and restores) to read the access-log metadata.

## Notes
- Readiness only moves forward, and `src/app.ts`'s auto-start is skipped under `NODE_ENV=test`. The process therefore starts in "booting". The lifecycle is a single test because separate cases would pass only in file order, and the suite also runs shuffled. Once the test finishes, the process is left in the draining phase.
- The malformed-id test uses a non-UUID string instead of CR/LF characters. Node's HTTP client already rejects those in header values. The shape check is what blocks log injection from values a client can actually send.
- The file's header says it covers `/observability/*`, but the tests visible here exercise `/`, unknown routes, `/livez` and `/readyz`.
