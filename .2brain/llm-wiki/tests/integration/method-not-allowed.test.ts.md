---
source: tests/integration/method-not-allowed.test.ts
source_sha256: 4a55763b408e60b3e08a3e942be3b7e33da5f49505a4ad81f3797818acd50716
context_sha256: c1965d843ef3c4d0ff4c9485f66714a8652a2644d67d9a70f6a15334822bd23b
generated_at: 2026-12-14T08:39:25.126496+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/method-not-allowed.test.ts

## Purpose
Integration test, run through the real app, for HTTP method handling. It checks that a known path called with an undeclared method returns 405 with an `Allow` header (RFC 9110 §15.5.6), that unknown paths still return 404, and that preflight and HEAD keep working. It also checks what `OPTIONS` reports for a path.

## Key elements
- `ALLOWED_ORIGIN`: the first entry of `NODE_CORS_ORIGIN`, defaulting to `http://localhost:8080`.
- `PATHS`: one row per path in the spec, as `[route, first operation, declared methods]`. It is derived from `listOperations()`, so new paths are swept automatically.
- `ALL_METHODS`: `get`, `post`, `put`, `patch` and `delete`, the verbs the sweep tries.
- **Wrong method on a known path:** `DELETE /config` returns 405 with `Allow: GET, HEAD, OPTIONS`, error code `METHOD_NOT_ALLOWED`, and `application/problem+json`.
- **Spec sweep:**
  - A guard test asserts more than 5 paths were found.
  - Another test asserts the seeded world contains only `noteId`.
  - A per-path `it.each`, authenticated as admin with a 60s timeout, requests every undeclared method. Each must return 405 with the expected `Allow`. `Allow` is the declared methods, plus `HEAD` if `get` is declared, plus `OPTIONS`, sorted.
- **What stays as it was:**
  - Unknown paths return 404.
  - A preflight returns 204.
  - `HEAD /livez` returns 200.
- **OPTIONS behavior:**
  - `Allow` and `Accept-Patch` (`application/merge-patch+json`) appear only where the path has PATCH.
  - A literal path (`/notes/search`) wins over its templated sibling.
  - The 204 has no `Content-Length`.
  - `Allow` is identical for refused, allowed and absent origins.
  - A real preflight keeps its CORS headers.
  - Plain `OPTIONS` on an unknown path returns 404, but a preflight there returns 204.
  - `OPTIONS` and a 405 report the same `Allow` set, which lists `OPTIONS` itself.

## Relationships
- `tests/support/http.ts`: provides `api()` (the request client) and `authenticateAs('admin')` (returns `user` and `bearer`).
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module load to prepare the test database.
- `tests/support/spec-walk.ts`: provides `listOperations()` and the `HttpMethod` and `Operation` types used to build `PATHS`.
- `tests/support/spec-world.ts`: `seedWorld(user, path?)` seeds rows, and `buildUrl(operation, world)` builds a concrete URL with real ids.

## Notes
- The sweep runs as admin on purpose. The early 405 guard runs before module auth on literal paths and shadowed templates. Only a templated path with no more specific sibling reaches the router's auth, which would return 401 to an anonymous caller first.
- The "seeds the rows of every installed module, and only those" test fails if a module's seeder goes unfound. Otherwise those paths would be called with a well-formed id and the sweep would test less without failing.
- The `PATHS.length > 5` check stops the sweep from passing while testing nothing.
