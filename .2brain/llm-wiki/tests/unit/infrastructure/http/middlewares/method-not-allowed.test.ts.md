---
source: tests/unit/infrastructure/http/middlewares/method-not-allowed.test.ts
source_sha256: f9b5016d1e43f7f9417ac1ae15eb458d27ad68a00f27422e67fe775be6312027
context_sha256: 1efba343c8057d976ade959013bf9c7b130e9a1ab26f39e4e306396a12a4dd9f
generated_at: 2026-12-14T13:48:13.221771+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/method-not-allowed.test.ts

## Purpose
Unit tests for the `methodNotAllowed` Express middleware, the 405 guard. The tests run it against real Express request objects and a small hand-written route table. They check when it answers 405 with an `Allow` header and when it passes the request on.

## Key elements
- `TABLE`: a fixed `OperationRoute[]` fixture. It holds:
  - `/things` (GET, POST).
  - The literal `/things/search` (POST).
  - The templated `/things/{id}` (DELETE, PATCH, PUT).
  - `/things/{id}/items/sync` (POST).
  - `/things/{id}/items/{id}` (GET).
  - `/ghosts`, owned by a module the build does not serve.
  - `/ping`, a system route with `module: null`.
- `Outcome`: a record of what the guard did, with `status`, `allow` and `passed`.
- `run(method, path, shadowedOnly = false)`: builds a request from `express.request` with `method` and `path` defined on the instance. It builds a stub `Response` that captures `Allow` and the status code. It then calls `methodNotAllowed(TABLE, new Set(['things']), shadowedOnly)` and returns the `Outcome`.
- The `describe('methodNotAllowed')` suite covers:
  - 405 with a sorted `Allow` list, where HEAD is added beside GET.
  - Declared methods and HEAD passing through.
  - OPTIONS always passing through, because the CORS layer answers it.
  - Unknown paths and paths of unserved modules passing through to the 404.
  - System routes (no module) being judged.
  - A trailing slash being treated as the same path.
  - `Allow` being the union of every template a path matches. For example, `/things/search` also matches `/things/{id}`, so PATCH passes, and GET gets a 405 listing `DELETE, OPTIONS, PATCH, POST, PUT`.
- The nested `before the routers (literal paths only)` suite uses `shadowedOnly = true`. In that mode:
  - Literal paths are judged only by their own methods.
  - Templated paths are left to the routers.
  - The templated sibling of a literal path is also left to the routers.

## Relationships
- `src/infrastructure/http/middlewares/method-not-allowed.ts`: the unit under test. Its `methodNotAllowed(table, servedModules, shadowedOnly)` factory returns the middleware.
- `tests/support/stub.ts`: supplies `asStub` (imported as `@tests/stub`), used to build the partial `Response` stub.
- `@api/operation-routes`: only the `OperationRoute` type is imported, to type the fixture.

## Notes
- `path` is a getter on Express's prototype, so the test redefines it with `Object.defineProperties` rather than assigning to it.
- The second argument, `new Set(['things'])`, is the set of served modules. This is why `/ghosts` passes through.
- The guard is synchronous, so `run` needs no awaiting.
