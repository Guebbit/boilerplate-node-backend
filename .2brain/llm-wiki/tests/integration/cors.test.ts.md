---
source: tests/integration/cors.test.ts
source_sha256: ae78ac66b1184e69da84a3ecc754ad527fde3268f6e16986ac29413b2823fa83
context_sha256: 4f45cb1ab0ee12162c26b37a3a60c14f07e75bc4bfeb42627601fb9968b7d330
generated_at: 2026-12-14T13:07:24.635416+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/cors.test.ts

## Purpose
Integration tests that pin how the app answers requests from a disallowed CORS origin. A refused origin must only lose the `Access-Control-Allow-Origin` header. The request itself must still succeed, and must not fail with a 500 through the express error chain. The file also checks the `Vary: Origin` header, preflight behavior, and the allowed and exposed header lists. It drives the real app, so the assertions cover the actual middleware order.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `ALLOWED_ORIGIN`: the first entry of `NODE_CORS_ORIGIN` (comma-split), falling back to `http://localhost:8080`. It is read from the environment so the test does not pass for the wrong reason when a checkout configures that variable.
- `DISALLOWED_ORIGIN`: `https://evil.example.com`.
- The `describe('CORS')` block covers these cases:
  - **Allowed origin:** it is reflected back in `access-control-allow-origin`.
  - **Disallowed origin on `GET /`:** returns 200 with body status `ok` and no allow header.
  - **`Vary: Origin`:** present for an allowed origin, a disallowed origin and no origin. It appears exactly once when `cors` adds its own.
  - **`POST /notes` with a disallowed origin and no sign-in:** returns 401, not a server error, and has no allow header.
  - **No `Origin` header:** returns 200 and no allow header. A literal `*` must not be returned.
  - **Disallowed preflight (`OPTIONS /notes`):** returns 204 with no allow header.
  - **Preflight allowed headers:** `antibot-challenge-token`, `analytics-consent` and `session-passive` are listed in `access-control-allow-headers`.
  - **Conditional writes:** `If-Match` is allowed on a `PATCH` preflight, and `ETag` is exposed.
  - **Exposed headers:** `location`, `content-disposition`, `idempotent-replayed`, `ratelimit` and `ratelimit-policy` are exposed. `cache-status` is not.

## Relationships
- `tests/support/api.ts`: supplies `api()` (imported as `@tests/api`), the request helper used for every call. It hits the real app.
- `tests/support/setup-test-db.ts`: supplies `setupTestDb()` (imported as `@tests/setup-test-db`), which sets up test database state.

## Notes
- A browser's same-origin policy withholds the response body from the calling page. curl and server-to-server callers are unaffected either way.
- A request with no `Origin` gets no allow header. This is intentional, because the config reflects the caller's origin and there is nothing to reflect.
- The 200-plus-no-header assertion for a disallowed origin is deliberately two-part. Fixing only one half would be a plausible half-fix.
- `cors` adds `Vary: Origin` only when it reflects an origin. The app therefore adds it itself for every caller, so a refused origin's answer is not cached under the same key as the real frontend's.
- Exposed headers are listed by name because `*` does not work with credentialed requests.
