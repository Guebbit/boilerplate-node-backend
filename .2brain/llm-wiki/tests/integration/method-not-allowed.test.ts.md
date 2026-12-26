---
source: tests/integration/method-not-allowed.test.ts
source_sha256: 3562260cefcdb8fba3257cc0ea000791044df6d1214c1afc3f4b9510a58b8ea9
context_sha256: ea1051d525ee7515684781cdaf57937a5e2e640c12df043a4ce2cbc6dd4b7007
generated_at: 2026-12-25T00:48:40.598033+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/method-not-allowed.test.ts

## Purpose
Integration test, run through the real app, for HTTP method handling. A known path called with a method it doesn't declare must answer 405 with an `Allow` header and the `METHOD_NOT_ALLOWED` problem+json error. Unknown paths must stay 404, and HEAD and OPTIONS must keep working (RFC 9110 §15.5.6).

## Key elements
- **`ALLOWED_ORIGIN`**: the first entry of `NODE_CORS_ORIGIN`, defaulting to `http://localhost:8080`. It matches how `cors.test.ts` reads the origin.
- **`ALL_METHODS`**: the verbs an operation can be declared under (`get`, `post`, `put`, `patch`, `delete`).
- **`PATHS`**: one row per path in the spec, as `[route, firstOperation, declaredMethods]`. It is derived from `listOperations()`, so new paths are swept without editing a list.
- **`describe('a wrong method on a known path')`**: `DELETE /config` returns 405, `Allow: GET, HEAD, OPTIONS`, code `METHOD_NOT_ALLOWED`, `application/problem+json`, and title `Method Not Allowed`.
- **`describe('every path of the spec…')`**:
  - A sanity test requires more than 40 paths, so the sweep can't pass by testing nothing.
  - A test checks that `seedWorld` returns exactly the id keys of the installed modules. `userId` is always present. `sessionId`, `noteId` and `personalTokenId` appear only when `account`, `notes` and `personal-tokens` are deployed.
  - An `it.each(PATHS)` sweep (60s timeout) authenticates as admin and builds a URL from a seeded world. It then calls every undeclared method and expects 405 with the exact `Allow` value. `Allow` is the declared methods, plus `HEAD` if `get` is declared, plus `OPTIONS`, sorted and comma-joined.
- **`describe('what stays as it was')`**: unknown paths return 404 for GET and DELETE, and `HEAD /livez` returns 200.
- **`describe('OPTIONS says what a path accepts')`**:
  - Note and user paths with a PATCH return 204 with `Allow` containing `PATCH` and `Accept-Patch` containing `application/merge-patch+json`.
  - Literal paths win over templated siblings (`/notes/search` gives `OPTIONS, POST` and no `Accept-Patch`; `/locales/apps` gives `GET, HEAD, OPTIONS`).
  - `/config` has no `Accept-Patch`, and its 204 has no `Content-Length`.
  - `Allow` is the same for a refused, an allowed and an absent `Origin`.
  - A real preflight keeps its CORS headers.
  - A plain OPTIONS on an unknown path is 404, while a preflight there is 204.

## Relationships
- `tests/support/api.ts` / `tests/support/http.ts`: the `@tests/http` import supplies `api()`, the supertest-style client, and `authenticateAs('admin')`, which returns the user and bearer token.
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module top to prepare the test database.
- `tests/support/spec-walk.ts`: supplies `listOperations`, `HttpMethod` and `Operation`, which drive the per-path sweep.
- `tests/support/spec-world.ts`: `seedWorld` seeds rows for the paths, and `buildUrl` turns an operation into a concrete URL.
- `tests/support/paths.ts`: `isDeployed(module)` selects the expected world keys per installed module.
- `src/modules/users/tests/factories.ts`: `createUser()` supplies the user passed to `seedWorld` in the world-keys test.

## Notes
- The sweep's comment says the early 405 guard in `src/app/routes.ts` runs before module auth on every literal path and every shadowed template. Only a templated path with no more specific sibling reaches the router's auth, which would give an anonymous caller a 401 first. The sweep therefore authenticates as admin.
- The test mirrors the guard's `Allow` rules: HEAD rides on GET, and OPTIONS is listed on any path with at least one method.
- A plain OPTIONS on an unknown path is 404 with no `Allow`, but a CORS preflight there is 204.
