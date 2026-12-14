---
source: tests/unit/infrastructure/http/preconditions.test.ts
source_sha256: ca778950e023dc59212a833bbfb07a5827deb4872d133c1f6ee27244ec7f3ef9
context_sha256: 1dde449e4675e087fd667591032233a67982ac0605a71fdfb896c25dc29ccf0c
generated_at: 2026-12-14T09:07:54.248095+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/preconditions.test.ts

## Purpose
Unit tests for the HTTP precondition helpers in `@infrastructure/http/preconditions`: parsing `If-Match`, stamping `ETag` on JSON responses, naming the resource on write answers, and stripping validators Express would otherwise add. The guiding rule is that an unparseable `If-Match` can never match, so a garbled header is refused rather than ignored (RFC 9110 §13.1.1).

## Key elements
- `requestWith(ifMatch?)`: stub `Request` whose `get('If-Match')` returns the given value.
- `makeResponse(headers)`: stub `Response` with `setHeader` and `json` as `jest.fn()`, and `req.headers`.
- `headOf(method)`: stub `Response` with `writeHead`, `removeHeader`, `setHeader`, `json` mocks and `req.method`. Also returns a matching stub `Request`.
- `describe('preconditionOf')`:
  - No header gives `undefined`, so the write stays unconditional.
  - One tag, or a list, gives `{ id, etags: [...] }`. Whitespace is trimmed and the `W/` prefix is kept.
  - `*` gives `etags: 'any'`.
  - Malformed values (`123`, `"1`, `"1" "2"`, `"1",`, `W/1`, `*, "1"`, empty string) give `etags: []`.
- `describe('setEtag')`:
  - Wraps the response's `json` method. When it runs, it sets `ETag` as `"<editRevision>.<16-char digest>"`, before the original `json` is called.
  - The digest changes with the body; the edit-counter part stays fixed.
  - `If-None-Match` is left in place for Express to evaluate.
  - A row with no `editRevision` leaves `json` unwrapped and sets no header.
- `describe('answerAsResource')`:
  - On write methods it stamps the ETag and sets `Content-Location`.
  - On `GET` and `HEAD` it sets no `Content-Location`.
  - An unversioned row gets neither header.
- `describe('dropUnownedValidators')`:
  - A middleware that wraps `writeHead`.
  - `PUT` answers lose both `ETag` and `Last-Modified`, even if `keepEtag` was called.
  - `POST`, `PATCH` and `DELETE` lose only Express's own `ETag`. They keep one set by `setEtag` or marked with `keepEtag`, as an idempotent replay does.
  - `GET` and `HEAD` leave `writeHead` untouched.
  - It always calls `next()` with no arguments.

## Relationships
- Tests `preconditionOf`, `setEtag`, `answerAsResource`, `keepEtag` and `dropUnownedValidators` from `src/infrastructure/http/preconditions.ts`.
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to build partial Express `Request` and `Response` stubs.

## Notes
- No real Express app is involved. Everything runs against hand-built stubs, so behavior that depends on Express internals, such as ETag evaluation, is not exercised.
- The ordering test records call order to show `ETag` is set before `json` sends the body.
- `dropUnownedValidators` is asserted through `writeHead`, so tests must call `response.writeHead(...)` to trigger header removal.
