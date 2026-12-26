---
source: src/modules/notes/tests/contract/api.contract.test.ts
source_sha256: d41f2169ee25cc2141d1549a521a97e813df0e2fcf6059954e2d44117e8481a9
context_sha256: 5dc5ac52b66bae0e9b8b36b5aa2987389c1f50a9e6eda874598f06d21b4a2bae
generated_at: 2026-12-25T00:24:55.989467+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/contract/api.contract.test.ts

## Purpose
Contract tests for the `/notes` routes. Each route is exercised over HTTP and judged against the OpenAPI contract, so every declared response is actually reached. Behavioural rules live in the integration suite. This file only confirms the contract. It also records which cases it leaves out. Bare 401, 403 and malformed-id cases are covered by `tests/contract/authorization-contract.test.ts` and `tests/integration/malformed-ids.test.ts`. A case belongs here only if it checks more than the status, such as an error `code` or a row left untouched. A module copied from this one should not add the omitted cases back.

## Key elements
- **`setupTestDb()`, `afterEach(emptyFileSandbox)`**: set up the test database and empty the file sandbox after each test.
- **`PNG_BYTES`**: a decodable PNG built once in `beforeAll` via `decodablePng()`. Uploads are digested inline when there is no broker.
- **`aStranger()`**: returns `{ id }` with a fresh ObjectId hex string, standing in for another note owner.
- **`A_NOTE`**: the default `{ title, body }` payload.
- **`createViaApi(bearer, body)`**: creates a note through `POST /notes`. It throws if the status isn't 201 and returns `{ id }`.
- **`statusOf(request)` / `etagOf(request)`**: await a supertest request and return its status or `ETag` header.
- **`NO_ACTIONS`**: the `actions` object with every flag false (publish, archive, unarchive, update, delete). It is what a caller who may do nothing to a note sees.
- **`describe` blocks visible**:
  - `POST /notes`
    - A staff-created draft returns 201, and the `location` header is `/notes/<id>`.
    - Customers (`user`, `unverified`) get 403, and `manager` is allowed.
    - An invalid body gets 422.
    - A whitespace-only title gets a field-level 422 with `details: { field: 'title' }`.
  - `GET /notes and POST /notes/search`
    - Lists only the caller's own notes, with pagination meta.
    - An admin sees everyone's.
    - Filters by `status` and sorts by `title`.
    - An out-of-set status gets 422.
    - The DTO search form works.
  - `GET /notes/{id}`
    - The owner gets 200 with an ETag.
    - Someone else's note is a 404, never a 403.
    - A published note is readable anonymously.
    - A signed-in stranger sees a published note with `NO_ACTIONS`.
    - An anonymous caller gets 404 for draft or archived notes.
    - The owner can read their archived note.
    - `admin` (readAll:Note) can read anyone's draft.
    - A missing id gets 404.
  - `PUT and PATCH /notes/{id}`
    - Only the start of the PUT "replaces the representation" case is visible.

## Relationships
- `src/modules/notes/tests/factories.ts`: `createNote` seeds notes directly in the database, with a chosen `userId`, `title` and `status`. `readNote` is also imported.
- `src/types/index.ts`: supplies `NoteStatus` (`draft`, `published`, `archived`) for seeding and parameterised cases.
- `tests/support/http.ts`: `api()`, `authenticateAs()` and `authenticateAsRole()` build requests and bearer-authenticated personas.
- `tests/support/contract.ts`: the side-effect import `@tests/contract` is what judges responses against the OpenAPI contract.
- `tests/support/setup-test-db.ts`, `file-sandbox.ts`, `ids.ts` (`MISSING_ID`), `images.ts` (`decodablePng`): the database, upload-sandbox, missing-id and PNG helpers.
- `tests/support/api.ts` is a graph neighbour, but no direct use of it is visible in the shown content.

## Notes
- A note that belongs to someone else is a 404, never a 403, so an id reveals nothing about ownership.
- Seeding by `createNote` is used when the owner is a stranger. `createViaApi` is used when the payload should be what the app itself produces.
- The sort test creates "A out" before "Z out" so that the default newest-first order would fail it if `sort=title` were ignored.
