---
source: tests/unit/infrastructure/http/preconditions.test.ts
source_sha256: bb67b3da3958b09a6d0128a18c5666302e1c4269b834d935c7691768494b1fb9
context_sha256: 1dde449e4675e087fd667591032233a67982ac0605a71fdfb896c25dc29ccf0c
generated_at: 2026-12-24T23:42:12.162828+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/preconditions.test.ts

## Purpose
Unit tests for `@infrastructure/http/preconditions`, which reads the `If-Match` request header and stamps or strips `ETag`/`Last-Modified` validators on Express responses. The tests pin down the rule that an unparseable `If-Match` can never match, so a garbled header is refused rather than ignored.

## Key elements
- `requestWith(ifMatch?)`: builds a stub `Request` whose `get('If-Match')` returns the given value.
- `makeResponse(headers)`: builds a stub `Response` with recorded `setHeader` and `json` mocks and a `req.headers` object.
- `headOf(method)`: builds a stub `Response` and `Request` for a given HTTP method. It records `writeHead`, `removeHeader` and `setHeader`.
- `describe('preconditionOf')`: malformed values (`123`, `"1`, `"1" "2"`, `"1",`, `W/1`, `*, "1"`, empty string) all give `{ id: 'a', etags: [] }`.
- `describe('setEtag')`:
  - The ETag has the form `"<editRevision>.<16-char digest of body>"` and is stamped only when the response's `json` method runs.
  - The header is set before the original `json` is called.
  - The digest changes with the body, while the edit-counter part stays the same.
  - `If-None-Match` is left for Express to evaluate.
  - A row with no `editRevision` leaves the response's `json` method unwrapped and sets no header.
- `describe('answerAsResource')`:
  - On write methods it sets both `Content-Location` and the real ETag.
  - On GET/HEAD it sets no `Content-Location`.
  - A row with no version gets neither header.
- `describe('dropUnownedValidators')`: middleware that wraps `writeHead`.
  - PUT: strips both `ETag` and `Last-Modified`, even an ETag the API made, and even one marked with `keepEtag`.
  - POST/PATCH/DELETE: strip only Express's own ETag. They keep one set by `setEtag` or marked with `keepEtag`, as an idempotent replay does.
  - GET/HEAD: `writeHead` is left untouched.
  - It always calls `next()` with no arguments.

## Relationships
- Tests `src/infrastructure/http/preconditions.ts`, importing `answerAsResource`, `dropUnownedValidators`, `keepEtag`, `preconditionOf` and `setEtag`.
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to build partial `Request` and `Response` objects.

## Notes
- Tests run against plain stubs and never use a real Express app.
- `answerAsResource` tests call the response's `json` method only where an ETag is expected, because the ETag is stamped lazily when it runs.
- A "row with no version" means no `editRevision`. Such a row gets no ETag, and `setEtag` leaves the response's `json` method unchanged.
