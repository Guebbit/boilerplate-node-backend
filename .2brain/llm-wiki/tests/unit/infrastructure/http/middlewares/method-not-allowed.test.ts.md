---
source: tests/unit/infrastructure/http/middlewares/method-not-allowed.test.ts
source_sha256: f9b5016d1e43f7f9417ac1ae15eb458d27ad68a00f27422e67fe775be6312027
context_sha256: 1efba343c8057d976ade959013bf9c7b130e9a1ab26f39e4e306396a12a4dd9f
generated_at: 2026-12-14T09:05:31.833404+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/method-not-allowed.test.ts

## Purpose
Unit tests for the `methodNotAllowed` Express middleware (the 405 guard). It drives the guard with real Express request objects against a small fixed route table, checking when it answers 405 with an `Allow` header and when it passes the request on.

## Key elements
- `TABLE`: a `readonly OperationRoute[]` covering a static/param pair (`/things` vs `/things/{id}`), a literal path under a templated one (`/things/search`, `/things/{id}/items/sync`), a templated sibling (`/things/{id}/items/{id}`), a path of a module not served in this build (`/ghosts`), and a system route with `module: null` (`/ping`).
- `Outcome`: records `status`, `allow` and whether the request `passed` to `next`.
- `run(method, path, shadowedOnly = false)`: builds a request from `Object.create(express.request)`, overriding `method` and `path` with `Object.defineProperties` because `path` is a prototype getter. It stubs the response (`setHeader`, `getHeader`, `removeHeader`, `status`, `json`) and invokes `methodNotAllowed(TABLE, new Set(['things']), shadowedOnly)`.
- Test cases:
  - 405 with a sorted `Allow` list, with `HEAD` added wherever `GET` is declared and `OPTIONS` always included.
  - Declared methods, `HEAD` and `OPTIONS` pass through.
  - Unknown paths and paths of unserved modules fall through to the 404.
  - System routes with no module are still judged.
  - A trailing slash is treated as the same path.
  - When a path matches several templates, the `Allow` list is the union of their methods (`/things/search` also matches `/things/{id}`).
  - A nested `describe` for `shadowedOnly = true` (the mount that runs before the routers): literal paths are judged by their own methods only, and templated paths are left to the routers.

## Relationships
- Tests `methodNotAllowed` from `src/infrastructure/http/middlewares/method-not-allowed.ts`. Its signature here is `(table, servedModules: Set, shadowedOnly)`, which returns the middleware.
- Uses `asStub` (imported via `@tests/stub`, defined in `tests/support/stub.ts`) to type the partial response object as `Response`.
- Takes the `OperationRoute` type from `@api/operation-routes`.

## Notes
- The served-module set is fixed to `{'things'}`, which is why `/ghosts` passes through while `/ping` (no module) is still judged.
- In `shadowedOnly` mode, `/things/1/items/abc` and `/things/abc` pass even for methods their templates don't declare, since the routers handle them later.
