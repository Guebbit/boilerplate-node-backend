---
source: src/infrastructure/http/middlewares/method-not-allowed.ts
source_sha256: 58de3137181f9d48f50cce8fffa81b6e2c1a1f91d070d80174ed5af24ddd452a
context_sha256: 5bcbbddb55786f97c00670f8c6a6365324711a7eebe096dc4e19c9e1c4600ef0
generated_at: 2026-12-14T10:42:47.700582+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/method-not-allowed.ts

## Purpose
Express middlewares that handle HTTP method mismatches against the generated contract path table. `methodNotAllowed` answers 405 with an `Allow` header (RFC 9110 §15.5.6) for a known path asked with an unsupported method, instead of the catch-all 404. `answerOptions` answers every `OPTIONS` request with 204 and `Allow`.

## Key elements
- `allowedMethods` (internal): computes the allowed methods for a path.
  - Considers routes whose module is `null` or in `served`, and whose `pattern` matches the path.
  - With `shadowedOnly`, counts only the most specific templates (fewest `{param}`), and only when one shadows another or a match has no `{param}`.
  - Adds `HEAD` wherever `GET` is present, and `OPTIONS` if any method exists.
  - Returns a sorted array; empty when no served path matches.
  - It is the single place `Allow` is computed, for both the 405 and the `OPTIONS` answer.
- `methodNotAllowed(routes, served, shadowedOnly = false)`: returns a `RequestHandler`.
  - Strips one trailing slash from the path.
  - Calls `next()` when no served path matches, the method is `OPTIONS`, or the method is allowed.
  - Otherwise sets `Allow` and calls `rejectResponse(response, 405)`.
- `answerOptions(routes, served, contentTypes)`: returns a `RequestHandler` that passes non-`OPTIONS` requests on.
  - It tries the literal-only (`shadowedOnly = true`) result first and falls back to all matches.
  - Known path: 204 with `Allow`, plus `Accept-Patch` when `PATCH` is allowed and a declared PATCH type exists.
  - `OPTIONS *` or a CORS preflight (`Access-Control-Request-Method` present): 204.
  - A plain `OPTIONS` on an unowned path: 404 via `rejectResponse`.
- `withoutTrailingSlash` / `patchTypes` (internal): path normalization, and the declared PATCH media types looked up via `declaredOperation`.

## Relationships
- `src/infrastructure/http/response.ts`: supplies `rejectResponse`, used for the 405 and the `OPTIONS` 404.
- `src/infrastructure/http/middlewares/content-type.ts`: supplies `declaredOperation`, so `Accept-Patch` reads the same table row as the 415 guard.
- `src/app/routes.ts` and `src/app/security.ts`: the app wiring that mounts these middlewares.
  - `methodNotAllowed` is mounted twice: with `shadowedOnly` before the routers, and plain before the 404 catch-all.
  - `answerOptions` is mounted right after `cors`, which runs with `preflightContinue: true`.
  - The exact split of mounts between the two files is not visible here.
- `tests/unit/infrastructure/http/middlewares/method-not-allowed.test.ts`: unit tests for this module.
- Types `OperationRoute` (`@api/operation-routes`) and `RequestContentType` (`@api/request-content-types`) describe the generated tables passed in.

## Notes
- `methodNotAllowed` never judges `OPTIONS`; `answerOptions` handles it earlier.
- A path of a module this build does not serve stays a 404.
- The `shadowedOnly` mount exists because OAS matches a literal path before a templated one, so `DELETE /locales/apps` must not reach `/locales/{locale}`.
- The shadowing rule is the file's own, not the OAS spec's: the template with fewer `{param}` wins.
- The 204 is sent with `end()`, so it carries no body or `Content-Length` (RFC 9110 §8.6).
- Further docs are referenced at `docs/understand/write-methods.md`.
