---
source: tests/integration/method-not-allowed.test.ts
source_sha256: dda44a58e7ef9e372df21f7f2bac9a072d8d4f08cce10363186daf076725c64e
context_sha256: ea1051d525ee7515684781cdaf57937a5e2e640c12df043a4ce2cbc6dd4b7007
generated_at: 2026-12-14T13:13:00.417849+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/method-not-allowed.test.ts

## Purpose
Integration test, run through the real app, for HTTP method handling. A known path asked with an undeclared method must answer 405 with an `Allow` header and a `METHOD_NOT_ALLOWED` problem+json body. Unknown paths must still be 404, and CORS preflight, HEAD and OPTIONS must keep working (RFC 9110 §15.5.6).

## Key elements
- **`ALLOWED_ORIGIN`**: the first entry of `NODE_CORS_ORIGIN`, defaulting to `http://localhost:8080`. It is used for preflight tests.
- **`ALL_METHODS`**: the verbs a spec operation can use (`get`, `post`, `put`, `patch`, `delete`).
- **`PATHS`**: one row per distinct spec path, as `[route, first operation, declared methods]`, built from `listOperations()`. Paths added to the spec are swept automatically.
- **`a wrong method on a known path`**: `DELETE /config` returns 405, `Allow: GET, HEAD, OPTIONS`, code `METHOD_NOT_ALLOWED`, type `application/problem+json`, and a body with title and status.
- **Spec sweep**:
  - Guards against an empty walk by requiring more than 40 paths.
  - Checks that `seedWorld` returns `userId`, plus `sessionId` if the `account` module is deployed and `noteId` if `notes` is deployed.
  - For each path, authenticates as admin and builds a URL from the seeded world. It then calls every undeclared method and expects 405 with an `Allow` header equal to the sorted declared methods, plus `HEAD` if `get` is declared, plus `OPTIONS`.
  - Uses a 60s timeout per path.
- **`what stays as it was`**: `/nope` returns 404 for GET and DELETE. A preflight `OPTIONS /config` returns 204. `HEAD /livez` returns 200.
- **`OPTIONS says what a path accepts`**:
  - `Allow` and `Accept-Patch: application/merge-patch+json` appear on `/notes/:id` and `/users/:id`, which have PATCH.
  - They are absent on paths without PATCH, such as `/config`.
  - Literal paths (`/notes/search`, `/locales/apps`) win over their templated siblings.
  - The 204 carries no `Content-Length`.
  - `Allow` is identical for refused, allowed and absent `Origin` values.
  - A real preflight keeps its CORS headers.
  - A plain OPTIONS on an unknown path is 404, while a preflight there is 204.
- **`Allow lists OPTIONS itself`**: the OPTIONS 204 and the 405 return the same `Allow` set.

## Relationships
- `tests/support/api.ts` and `tests/support/http.ts`: provide `api()` (the request client against the real app) and `authenticateAs('admin')`, which returns a user and bearer token. The file imports them via the `@tests/http` alias.
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called once at module top to prepare the test database.
- `tests/support/spec-walk.ts`: supplies `listOperations`, `HttpMethod` and `Operation` for enumerating the spec.
- `tests/support/spec-world.ts`: `seedWorld` seeds rows for the installed modules, and `buildUrl` turns an operation into a concrete URL.
- `tests/support/paths.ts`: `isDeployed(module)` decides which world keys are expected.
- `src/modules/users/tests/factories.ts`: `createUser` supplies the user for the world-seeding test.

## Notes
- The sweep authenticates as admin on purpose. The comment says the early 405 guard in `src/app/routes.ts` runs before module auth on literal paths and shadowed templates. A templated path with no more specific sibling reaches the router's auth first, so an anonymous caller would get 401.
- The comment says `ALLOWED_ORIGIN` is read the same way as in `cors.test.ts`.
- Some tests hard-code paths (`/notes/...`, `/users/...`, `/locales/apps`), so they depend on those modules being present.
