---
source: tests/integration/bad-bodies.test.ts
source_sha256: 6f30b4ff9aacb59687a5973d2503dd84db5a68e0d4e675fb5bc003447303e91e
context_sha256: f13c68222b63e9055870e75dc0d020c37dfd01d2520904516f2e9aa8062f4914
generated_at: 2026-12-14T13:06:38.527881+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/bad-bodies.test.ts

## Purpose
Integration tests pinning what a request with a bad body receives: the right 4xx status and never a 500, so client errors stay distinguishable from server faults in metrics and alerting. It covers body-parser refusals (413, 400, 422, 415), malformed multipart (400), and requests with no content-type, where the route answers for itself. The header comment says the file also holds hostile-content cases (depth, `__proto__`) that need the same harness. Those cases fall in the part of the file not shown here.

## Key elements
- **Status table (header comment)**: the expected answer for each kind of bad input.
  - Oversized body: 413.
  - Malformed JSON: 400.
  - JSON that is not an object: 422.
  - Unreadable charset or content-encoding, or an undeclared content-type: 415.
  - Malformed multipart: 400.
  - No content-type: the route's own answer.
- **`OVERSIZED_BODY`**: a JSON body of about 200 kB, past `NODE_JSON_BODY_LIMIT` (100 kB by default).
- **`adminBearer` / `signedIn`**: a lazily created admin session. `signedIn` is reset in `beforeEach` because `setupTestDb` empties the database between tests.
- **`BODY_READING_ROUTES`**: routes that read `request.body` without parsing it through Zod first. These are where a guard is required, because Express 5 leaves `request.body` undefined when no parser matched. The list covers `POST /notes`, `PUT /notes/{id}/cover`, `POST /account/login`, `POST /account/signup`, `PUT /account` and `POST /users`. Each entry has an optional `authorize` function.
- **`DOORS`**: a guarded POST (`/notes`) and a public POST (`/account/login`). Refusals are app-level, so each must hold on both.
- **`credentialOf(authorize?)`**: builds the `Authorization` header for a door, or an empty object.
- **`describe('a body the parser refused')`**:
  - 413 on an oversized body, and 400 `BAD_REQUEST` on malformed JSON, both on each door.
  - 422 `VALIDATION_ERROR` for the bodies `5`, `"x"`, `true`, `null` and `[]`, across `POST /notes`, `POST /notes/search`, login, and merge-patch on notes and users.
  - 415 for any body sent to `POST /notes/{id}/publish`, which declares none.
  - 415 `UNSUPPORTED_MEDIA_TYPE` for an unreadable charset and for an unreadable content-encoding. These are two separate body-parser throw sites.
  - A contract check that the bundled `openapi.yaml` lists a `415` response, referencing `UnsupportedMediaType`, under each door's `post.responses`.
  - A check that the error body does not leak parser wording such as "JSON" or "position".
- **`describe('a malformed multipart body')`**: drives `UPLOAD_ROUTES` (note cover, `/account`, `/users/{id}`) with `MALFORMED_BODIES` ("no boundary" and "cut short"), expecting 400. The rest of this block is not shown here.

## Relationships
- `@tests/http` provides `api()` (the HTTP client) and `authenticateAs(role)`, which returns a `bearer`. This is the file's main harness. The listed neighbors `tests/support/api.ts` and `tests/support/http.ts` appear to be the support layer behind it.
- `@tests/setup-test-db` (`setupTestDb()`) is called at module level and resets the database between tests.
- `@modules/users/tests/factories` supplies `createUser` and `PLAIN_PASSWORD`, which are used in the part of the file not shown here.
- `@tests/problem` supplies `withoutInstance`, and `@tests/ids` supplies `MISSING_ID`, a non-existent id used in route paths. `@tests/stub` supplies `asStub`. The visible portion does not use `withoutInstance` or `asStub`.

## Notes
- **Express 5 `request.body`**: the missing-content-type case is not answered with a 400. The guard at each read lets the request reach its route, which answers a request with no fields, normally 422. The header says login's answer differs from a wrong-password answer, and that this is intentional.
- **Auth before body**: routes behind an auth guard need `authorize` so a session exists first. Otherwise a body-parsing test would get a 401.
- **Multer**: it does not protect the multipart routes, because it calls `next()` untouched when the content-type is not multipart. Those routes are in `BODY_READING_ROUTES` for that reason.
- **Real headers only**: the 415 tests send real client headers to the real parser. They do not hand-set `.status` on an `Error`.
- **Charset behavior**: `charset=utf-7` is accepted outright, and `charset=utf-32` returns 400 `entity.parse.failed`, not 415.
- **Constant error message**: the message must stay a constant of the app's own. Forwarding body-parser's text is discouraged.
- **Contract check**: the test reads `openapi.yaml` from the repo root (two directories above the test) with the `yaml` package.
