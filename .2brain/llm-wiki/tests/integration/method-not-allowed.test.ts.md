---
source: tests/integration/method-not-allowed.test.ts
source_sha256: f957b57b3876ffe16c6db09b2c5d770883567955cbddff9890569a4dfffa743d
context_sha256: c1965d843ef3c4d0ff4c9485f66714a8652a2644d67d9a70f6a15334822bd23b
generated_at: 2026-12-24T23:37:20.202890+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/method-not-allowed.test.ts

## Purpose
Integration test, run through the real app, that checks how the API handles wrong HTTP methods. A known path called with an undeclared method must answer 405 with an `Allow` header and a `METHOD_NOT_ALLOWED` problem+json body. Unknown paths must still return 404, and HEAD and OPTIONS (including CORS preflight) must keep working. It follows RFC 9110 §15.5.6.

## Key elements
- **`ALLOWED_ORIGIN`**: the first entry of `NODE_CORS_ORIGIN`, defaulting to `http://localhost:8080`. It matches how `cors.test.ts` reads it.
- **`ALL_METHODS`**: `get`, `post`, `put`, `patch` and `delete`, the verbs a spec operation can be declared under.
- **`PATHS`**: one row per distinct path in the spec, built from `listOperations()`. Each row is `[route, first operation, declared methods]`. It is derived from the spec, so new paths are swept automatically.
- **`describe('a wrong method on a known path')`**: `DELETE /config` returns 405. `Allow` is `GET, HEAD, OPTIONS`, the error code is `METHOD_NOT_ALLOWED`, the type is `application/problem+json`, and the body has `title` and `status`.
- **Spec sweep (`it.each(PATHS)`)**:
  - It authenticates as admin and seeds a world.
  - It builds a URL for each path.
  - It computes the expected `Allow` value: the declared methods, plus `HEAD` if `get` is declared, plus `OPTIONS`, sorted and comma-joined.
  - It sends every undeclared method and expects 405 with that `Allow`.
  - Each case has a 60s timeout.
- **Sweep sanity checks**:
  - The sweep must find more than 5 paths.
  - The seeded world must contain exactly `['noteId']`, so a module whose seeder went unfound is caught.
- **"What stays as it was"**: unknown `/nope` returns 404 for GET and DELETE, and `HEAD /livez` returns 200.
- **`OPTIONS` tests**:
  - `/notes/some-id` returns 204 with `Allow` containing `PATCH` and `Accept-Patch` containing `application/merge-patch+json`.
  - `/config` has no `Accept-Patch`.
  - The literal `/notes/search` wins over its templated sibling (`Allow: OPTIONS, POST`).
  - The 204 has no `Content-Length`.
  - `Allow` is the same for a refused, an allowed and an absent `Origin`, and the refused origin gets no `access-control-allow-origin`.
  - A real preflight keeps `access-control-allow-methods` (containing `PATCH`) and echoes the origin.
  - A plain OPTIONS on an unknown path returns 404 with no `Allow`, while a preflight there returns 204.

## Relationships
- `tests/support/http.ts`: provides `api()` (the supertest-style client) and `authenticateAs()` (returns a user and bearer token).
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module top level to prepare the test database.
- `tests/support/spec-walk.ts`: provides `listOperations()` and the `HttpMethod` and `Operation` types used to enumerate the spec's paths and methods.
- `tests/support/spec-world.ts`: provides `seedWorld()` to create rows for path parameters and `buildUrl()` to turn an operation into a concrete URL.

## Notes
- The sweep runs as admin. A comment explains that the early 405 guard in `src/app/routes.ts` runs before module auth on literal paths and shadowed templates. A templated path with no more specific sibling reaches router auth first, so an anonymous caller would get 401.
- The expected `Allow` list follows the guard's rule: HEAD is added wherever GET is declared, and OPTIONS wherever the path has any method.
- Failures in the sweep show the method alongside the status, via `expect([method, status]).toEqual([method, 405])`.
