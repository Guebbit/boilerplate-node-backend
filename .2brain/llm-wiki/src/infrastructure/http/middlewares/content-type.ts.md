---
source: src/infrastructure/http/middlewares/content-type.ts
source_sha256: c051029ae457ed7d7d0e1da8a4baea7ec14922a905f779f6b9a3fe9f97d48376
context_sha256: ed6135e3c62fe7466bf106ac9a42d4b08d256dcde9b57c16db46c60aea796a99
generated_at: 2026-12-14T10:41:50.761733+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/content-type.ts

## Purpose
The 415 guard. A write request whose body is in a media type the operation does not declare is refused with `415 Unsupported Media Type`. Without it, the JSON body parser only parses the types it is told to, so any other body arrives as `{}`, and an all-optional PATCH schema would accept that `{}` and return a 200 that changed nothing.

## Key elements
- `requireDeclaredContentType(operations)`: factory returning an Express `RequestHandler`, built from the generated operation table. It strips a trailing slash from the path and looks up the operation. If the operation exists, the request carries a body, and the body type is not accepted, it answers 415. Otherwise it calls `next()`.
- `declaredOperation(operations, method, path)`: exported lookup returning the first table row whose method equals the request method and whose `pattern` matches the path. The table is ordered most specific first (fewest `{param}` segments), so a literal path beats a templated one. Returns `undefined` for unknown routes.
- `carriesBody` (internal): true if `Transfer-Encoding` is present or `Content-Length` is greater than 0. It is used instead of type-is's own check, which counts `Content-Length: 0` as a body.
- `acceptsBody` (internal): `false` when the operation declares no types. Otherwise it returns whether `request.is(types)` is not `false`.

## Relationships
- `src/infrastructure/http/response.ts`: `rejectResponse(response, 415, [...])` produces the error response.
- `src/infrastructure/i18n/index.ts` (`t`): supplies the localized message for the 415 error.
- `declaredOperation` is shared with the `OPTIONS` answer's `Accept-Patch`, so both name the same list of types.
- `tests/unit/infrastructure/http/middlewares/content-type.test.ts` is the unit test.
- `src/app/security.ts`, `src/infrastructure/http/middlewares/method-not-allowed.ts` and `src/infrastructure/i18n/context.ts` are graph neighbors. This file does not import them, so any link is by app wiring or shared conventions rather than visible here.

## Notes
- Only requests that carry a body are judged. A body-less action POST passes, and a missing required body is left to the schema's own 422.
- A route not found in the table is left alone.
- A body-less operation (empty `types`) rejects any body. It sets neither `Accept` nor `Accept-Patch`, because `request.is([])` would otherwise return the request's own type rather than `false`.
- The 415 response sets `Accept` to the declared types (RFC 9110 §12.5.1), and `Accept-Patch` as well for PATCH (RFC 5789 §2.2). The error body's `details.accepted` lists the same types.
- The module's `@see` points to `docs/understand/write-methods.md`, in the PATCH (JSON Merge Patch) section.
