---
source: tests/unit/infrastructure/http/preconditions.test.ts
source_sha256: ca778950e023dc59212a833bbfb07a5827deb4872d133c1f6ee27244ec7f3ef9
context_sha256: 1dde449e4675e087fd667591032233a67982ac0605a71fdfb896c25dc29ccf0c
generated_at: 2026-12-14T13:51:02.818890+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/preconditions.test.ts

## Purpose
Unit tests for `@infrastructure/http/preconditions`. They cover reading the `If-Match` header into a precondition, stamping an `ETag` on JSON responses, and removing validators the API doesn't own. The guiding rule is that an unparseable `If-Match` can never match, so a garbled header is refused instead of ignored.

## Key elements
- **`requestWith(ifMatch?)`**: builds a stub `Request` whose `get('If-Match')` returns the given value.
- **`makeResponse(headers)`**: builds a stub `Response` with recorded `setHeader` and `json` mocks and a `req.headers` object.
- **`headOf(method)`**: builds a stub `Response` with mocked `writeHead`, `removeHeader`, `setHeader` and `json`. It also returns a matching stub `Request`.
- **`preconditionOf` tests**:
  - No header gives `undefined`, so the write stays unconditional.
  - A single tag, or a list with trimmed gaps and the `W/` prefix kept, gives `{ id, etags: [...] }`.
  - `*` gives `etags: 'any'`.
  - Malformed values give `etags: []`. These are `123`, `"1`, `"1" "2"`, `"1",`, `W/1`, `*, "1"` and the empty string.
- **`setEtag` tests**:
  - It wraps the response's `json` method, and the header is stamped only when `json` runs.
  - The header has the form `"<editRevision>.<16-char digest>"`.
  - The header is set before the original `json` is called.
  - The digest changes with the body, but the edit part stays the same.
  - `If-None-Match` is left for Express to evaluate.
  - A row with no `editRevision` leaves the response's `json` untouched and sets no header.
- **`answerAsResource` tests**:
  - On write methods it stamps the ETag and sets `Content-Location`.
  - On `GET` and `HEAD` it sets no `Content-Location`.
  - A row with no version gets neither header.
- **`dropUnownedValidators` tests**:
  - On `PUT` it strips both `ETag` and `Last-Modified` when the head is written, even if `keepEtag` was called.
  - On `POST`, `PATCH` and `DELETE` it strips only Express's own `ETag`.
  - It keeps a tag made by `setEtag` or marked with `keepEtag`, which is what an idempotent replay uses.
  - `GET` and `HEAD` leave `writeHead` unreplaced.
  - It always calls `next()` with no arguments.

## Relationships
- Exercises `src/infrastructure/http/preconditions.ts` through its exports `preconditionOf`, `setEtag`, `answerAsResource`, `dropUnownedValidators` and `keepEtag`.
- Imports `asStub` from `tests/support/stub.ts` (via the `@tests/stub` alias). It uses it to build partial Express `Request` and `Response` objects.

## Notes
- The tests use hand-built stubs and no real Express server. They observe behavior through the `jest.fn()` mocks on `setHeader`, `removeHeader`, `writeHead` and `json`.
- `dropUnownedValidators` works by wrapping `writeHead`, so its effects only appear once `response.writeHead(...)` is called.
