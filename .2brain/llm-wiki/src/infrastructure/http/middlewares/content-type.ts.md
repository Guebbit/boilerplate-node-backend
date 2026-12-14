---
source: src/infrastructure/http/middlewares/content-type.ts
source_sha256: c051029ae457ed7d7d0e1da8a4baea7ec14922a905f779f6b9a3fe9f97d48376
context_sha256: ed6135e3c62fe7466bf106ac9a42d4b08d256dcde9b57c16db46c60aea796a99
generated_at: 2026-12-14T07:51:05.000673+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/content-type.ts

## Purpose
Implements the 415 guard: an Express middleware that refuses a write request whose body is in a media type the operation does not declare. It exists because the JSON body parser only parses the types it is told to. Any other body arrives as `{}`, and an all-optional PATCH schema would accept that as a 200 that changed nothing. The honest answer is 415 Unsupported Media Type (RFC 9110 §15.5.16).

## Key elements
- `requireDeclaredContentType(operations)` builds the `RequestHandler` from the generated operation table.
  - It strips a trailing slash from the request path, then looks up the operation.
  - If the operation exists, the request carries a body, and the body type is not accepted, it responds 415. Otherwise it calls `next()`.
  - Unknown routes and body-less requests pass through.
  - The 415 sets `Accept` to the declared types. For `PATCH` it also sets `Accept-Patch`. Both headers are skipped when the operation declares no types.
  - The 415 body is built with `rejectResponse` and has an unsupported-media-type error code, a translated message (`generic.error-unsupported-media-type`), and `details: { accepted: [...] }`.
- `declaredOperation(operations, method, path)` is exported. It returns the first `RequestContentType` row whose method equals the request's and whose `pattern` matches the path, or `undefined`.
- `carriesBody` (internal) is true for any `Transfer-Encoding` header or a `Content-Length` above 0.
- `acceptsBody` (internal) is false when the operation declares no types. Otherwise it uses `request.is(types) !== false`.

## Relationships
- `src/infrastructure/http/response.ts`: `rejectResponse` produces the 415 error response.
- `src/infrastructure/i18n/index.ts`: `t()` supplies the localized error message. The `context.ts` neighbor is not imported here.
- `src/app/security.ts`: a graph neighbor. It is presumably where the middleware is wired in, but that is not visible in this file.
- `src/infrastructure/http/middlewares/method-not-allowed.ts`: a neighbor in the same middleware folder. The comments say `declaredOperation` is shared with the `OPTIONS` answer's `Accept-Patch`, so both name the same list.
- `tests/unit/infrastructure/http/middlewares/content-type.test.ts`: the unit tests for this module.

## Notes
- Operation order matters. The table must list operations with the fewest `{param}` segments first, so `/notes/search` is not read as `/notes/{id}`. `declaredOperation` takes the first match.
- `carriesBody` is used instead of type-is's own body check because that check counts `Content-Length: 0` as a body. It would 415 every action POST sent with a content type and no content.
- A missing required body is not handled here. It is left to the schema, which answers 422.
- An empty `types` list means the operation takes no body. This case is decided explicitly because `request.is([])` would return the request's own type rather than `false`.
