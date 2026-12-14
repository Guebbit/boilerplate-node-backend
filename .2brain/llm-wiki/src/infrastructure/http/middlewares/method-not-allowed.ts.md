---
source: src/infrastructure/http/middlewares/method-not-allowed.ts
source_sha256: 58de3137181f9d48f50cce8fffa81b6e2c1a1f91d070d80174ed5af24ddd452a
context_sha256: 5bcbbddb55786f97c00670f8c6a6365324711a7eebe096dc4e19c9e1c4600ef0
generated_at: 2026-12-14T07:52:08.827432+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/method-not-allowed.ts

## Purpose
Express middlewares that handle the "known path, wrong method" case. `methodNotAllowed` answers 405 with an `Allow` header (RFC 9110 §15.5.6) instead of the catch-all 404. `answerOptions` answers every `OPTIONS` request with the methods a path accepts. Both compute `Allow` from the generated path table.

## Key elements
- `allowedMethods(routes, served, path, shadowedOnly)` (internal): the single place `Allow` is computed. It collects the methods of every route whose module is `null` or served and whose pattern matches the path.
  - It adds `HEAD` wherever `GET` is present, and `OPTIONS` whenever any method exists.
  - Returns a sorted array, empty if no served path matches.
  - With `shadowedOnly`, it keeps only the most specific templates (fewest `{param}`), and only when one template shadows another or a match has no `{param}`.
- `methodNotAllowed(routes, served, shadowedOnly = false)`: builds the 405 guard.
  - Strips a trailing slash from `request.path`, then computes the allowed methods.
  - Calls `next()` if nothing matches, the request is `OPTIONS`, or the method is allowed.
  - Otherwise sets `Allow` and sends 405 through `rejectResponse`.
- `answerOptions(routes, served, contentTypes)`: builds the `OPTIONS` handler. It passes non-`OPTIONS` requests on.
  - It uses the literal (most specific) templates first, and falls back to all matches if there are none.
  - When the path has allowed methods it sets `Allow`, plus `Accept-Patch` if `PATCH` is allowed and the path has declared PATCH types.
  - With no allowed methods, it returns a 404 problem via `rejectResponse`, unless the request is `OPTIONS *` or a CORS preflight (`Access-Control-Request-Method` present).
  - It always ends with `204` and no body.
- `withoutTrailingSlash`, `patchTypes` (internal): trailing-slash normalisation, and PATCH media-type lookup via `declaredOperation`.

## Relationships
- `src/infrastructure/http/response.ts`: supplies `rejectResponse`, which builds the 405 and 404 responses.
- `src/infrastructure/http/middlewares/content-type.ts`: supplies `declaredOperation`. `Accept-Patch` reads the same PATCH row the 415 guard uses.
- `src/app/routes.ts` and `src/app/security.ts`: the neighbors that wire these middlewares. The file's docs describe `methodNotAllowed` mounted twice, with `shadowedOnly` before the routers and without it just before the 404 catch-all. `answerOptions` is mounted right after `cors`. I can't confirm which of those two files does which mounting from this file alone.
- `tests/unit/infrastructure/http/middlewares/method-not-allowed.test.ts`: the unit tests for this file.
- Consumes the `OperationRoute` (`@api/operation-routes`) and `RequestContentType` (`@api/request-content-types`) generated tables.

## Notes
- Paths of modules the build does not serve stay 404, because only `served` modules (or routes with `module === null`) count.
- The shadow rule is the file's own, borrowed from OAS ("a concrete path beats a templated one"). For example, `DELETE /locales/apps` must not reach `/locales/{locale}`.
- `methodNotAllowed` never judges `OPTIONS`, because `answerOptions` answers it earlier. This relies on `cors` running with `preflightContinue: true`, so every `OPTIONS` reaches `answerOptions`.
- `allowedMethods` calls `Math.min` and `Math.max` over the matches. With no matches they evaluate to `Infinity` and `-Infinity`, and the result is an empty list anyway.
- The 204 is sent with `end()` so it carries no `Content-Length` (RFC 9110 §8.6).
- See `docs/understand/write-methods.md` for the design background.
