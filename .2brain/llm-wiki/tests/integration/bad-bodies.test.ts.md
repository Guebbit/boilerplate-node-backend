---
source: tests/integration/bad-bodies.test.ts
source_sha256: 3d9f92966fddca1300e96a2d40e0dc2408f2ab3707597f23f107c0e898c4c93a
context_sha256: 838468703da9576cbe862be4b2582412eda675f8e624aa9076b183472a26d6a3
generated_at: 2026-12-14T08:36:12.938432+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/bad-bodies.test.ts

## Purpose
Integration test asserting what a request with a bad body receives: a precise 4xx status, and never a 500. A client error must be distinguishable from a server fault in metrics and alerting, so no single malformed request should be able to drive the 5xx rate. It also covers hostile-but-well-formed content (excessive nesting, `__proto__`), since those cases need the same harness.

## Key elements
- **Status table (from the header doc):** over `NODE_JSON_BODY_LIMIT` → 413; malformed JSON → 400; non-object JSON → 422; unreadable charset or content-encoding → 415; undeclared content-type → 415; malformed multipart → 400; no content-type → the route's own answer.
- `OVERSIZED_BODY` — a JSON body of about 200k characters, past the 100kb default limit.
- `BEARER` — `Bearer ${ADMIN_KEY}`, sent on every request so the body is the variable under test, not authentication.
- `BODY_READING_ROUTES` — routes that read `request.body` without going through Zod first: `POST /notes` and the multipart `PUT /notes/{id}/cover`. These are the sites that need an undefined-body guard.
- `describe('a body the parser refused')`:
  - 413 `CONTENT_TOO_LARGE`.
  - 400 `BAD_REQUEST` for malformed JSON.
  - 422 `VALIDATION_ERROR` for `5`, `"x"`, `true`, `null` and `[]` on `POST /notes`, a merge-patch `PATCH /notes/{id}`, and `POST /notes/search`.
  - 415 for any body sent to the action POST `/notes/{id}/publish`, which declares no body.
  - 415 `UNSUPPORTED_MEDIA_TYPE` for an unreadable charset and for an unreadable content-encoding, which are two separate body-parser throw sites.
  - A contract check that `openapi.yaml` lists a `415` response under `POST /notes`, referencing `UnsupportedMediaType`.
  - A check that the error body does not leak parser wording such as "JSON" or "position".
- `describe('a malformed multipart body')` — 400 for "no boundary" and "cut short" bodies on `PUT /notes/{id}/cover`.
- `describe('a body express never parsed')`:
  - 415 for `text/plain` on each body-reading route.
  - 415 for `text/plain` on a differently-cased path (`/Notes/...`).
  - With no content-type, the response is `< 500` and not 401.
  - A correct body still creates a note (201).
- `describe('hostile content in a well-formed body')` — starts with a test that a body nested more than 32 levels is refused with a 400 rather than a 500 (`limitJsonDepth`). The remaining cases (`__proto__`, etc.) are not visible in the content provided.

## Relationships
- `tests/support/http.ts` — supplies `api()` (the request client for every call) and `ADMIN_KEY` (used to build the bearer header).
- `tests/support/setup-test-db.ts` — `setupTestDb()` is called at module load to prepare the test database.
- `tests/support/ids.ts` — `MISSING_ID` fills the `{id}` in note routes, so requests reach body handling without a real record.
- `tests/support/stub.ts` — `asStub` is imported; its use is not visible in the portion shown.

## Notes
- Express 5 leaves `request.body` `undefined` when no parser matched, where express 4 gave `{}`. An unguarded destructure then throws synchronously, before any promise `.catch` can see it. The fix is a guard at each read, not a 400. The request reaches the route, which for a create answers 422.
- The bearer is always sent. A bare `< 500` assertion would also pass on a 401, so the no-content-type test explicitly asserts `not 401` to show the request got past auth.
- The 415 tests use real headers refused by the real parser, not hand-built `Error` objects with a `.status`, so the handler is not tested against fields the test itself wrote.
- Per the comments, `charset=utf-7` is accepted outright and `charset=utf-32` yields a 400 parse failure rather than a 415, so neither is used as a 415 case.
- The 415 contract check reads the bundled `openapi.yaml` at the repo root with `yaml` and inspects the operation's own `responses`, because the component is declared once whether or not the merge that attaches it to `POST /notes` ran.
- Error messages must stay constants of the app, never forwarded parser text.
- Non-object bodies are expected to be answered by the shape guard before any route. A route's own reader would have turned them into `{}`.
