---
source: tests/integration/cors.test.ts
source_sha256: ae78ac66b1184e69da84a3ecc754ad527fde3268f6e16986ac29413b2823fa83
context_sha256: 4f45cb1ab0ee12162c26b37a3a60c14f07e75bc4bfeb42627601fb9968b7d330
generated_at: 2026-12-14T08:36:44.121388+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/cors.test.ts

## Purpose
Integration tests that pin how the app treats a disallowed CORS origin: the origin is refused by omitting the `Access-Control-Allow-Origin` header, never by failing the request. Rejecting via `callback(new Error(...))` would push valid requests into the express error chain and return a 500, which anyone could trigger with a single header. The tests drive the real app, so they exercise the actual middleware order.

## Key elements
- `setupTestDb()` is called at module level to prepare the test database.
- `ALLOWED_ORIGIN` is the first entry of `NODE_CORS_ORIGIN` (comma-split), falling back to `http://localhost:8080`. It is read from the environment so the test does not pass for the wrong reason when a checkout sets that variable.
- `DISALLOWED_ORIGIN` is `https://evil.example.com`.
- `describe('CORS')` covers:
  - **Allowed origin:** it is reflected back in `access-control-allow-origin`.
  - **Disallowed origin:** `GET /` still returns 200 with `status: 'ok'` and no allow header.
  - **`Vary: Origin`:** present for an allowed origin, a disallowed origin, and no origin (via `it.each`). It appears exactly once when `cors` adds its own.
  - **Real endpoint:** `POST /notes` with a disallowed origin and no sign-in returns 401, not a 500, with no allow header.
  - **No `Origin` header:** returns 200 with no allow header. The config reflects the origin, so there is nothing to reflect, and it must not answer `*`.
  - **Disallowed preflight:** `OPTIONS /notes` returns 204 with no allow header.
  - **Preflight allow-headers:** `antibot-challenge-token`, `analytics-consent` and `session-passive` are listed in `access-control-allow-headers`.
  - **`If-Match` / `ETag`:** `If-Match` is allowed on a `PATCH` preflight, and `ETag` is exposed.
  - **Exposed headers:** `location`, `content-disposition`, `idempotent-replayed`, `ratelimit` and `ratelimit-policy` are exposed. `cache-status` must not be.

## Relationships
- `tests/support/api.ts` provides `api()` (imported as `@tests/api`), the HTTP client used for every request.
- `tests/support/setup-test-db.ts` provides `setupTestDb()` (imported as `@tests/setup-test-db`), which sets up the test database.
- The file imports nothing else. Its comments mention the production code that builds the origin allowlist and reads the pre-cleared custom headers, but the tests reach that code only through the real app via `api()`.

## Notes
- The `Vary: Origin` header is added by the app itself for all callers. `cors` only adds it when it reflects an origin, so without the app's own header a refused origin's response could be cached under the same key as the real frontend's.
- The disallowed-origin test asserts both halves (the route still answers, and the header is absent), because fixing only one is the likely half-fix.
- The browser's same-origin policy, not the server, withholds the body from the calling page. Curl and server-to-server callers are unaffected either way.
