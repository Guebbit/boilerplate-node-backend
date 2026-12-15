---
source: src/modules/notes/tests/contract/api.contract.test.ts
source_sha256: 6a58ad1e9cc0a6643776ab380e199a944b838c5de91f0965dd9035f562f6f409
context_sha256: 1d31f403a0f4210aeda68626c3f8e35601bd9264a1d8fb1e8e99c6c3510b97d4
generated_at: 2026-12-14T12:04:47.691075+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/contract/api.contract.test.ts

## Purpose
Contract tests for every `/notes` route over HTTP, judged against the OpenAPI spec. Each declared response should be reached at least once. Behavioural rules belong to the integration suite. One read is open to anonymous callers (a published note). The other routes need sign-in, and results are narrowed by who is asking. Someone else's note is a 404, never a 403, so an id reveals nothing about ownership.

## Key elements
- `import '@tests/contract'` and `setupTestDb()`: register the contract matching against the spec and set up the test database.
- `MALFORMED_ID`: a string no ObjectId can be built from.
- `PNG_BYTES`: a decodable PNG built once in `beforeAll` via `decodablePng()`. Uploads are digested inline when there is no broker.
- `afterEach(emptyFileSandbox)`: clears the file sandbox after every test.
- `aStranger()`: returns an object with only a fresh ObjectId hex `id`, standing in for another note owner.
- `A_NOTE`: the default `{ title, body }` payload.
- `createViaApi(bearer, body)`: creates a note through `POST /notes`. It throws with the status and body if the response isn't 201, and returns `{ id }`.
- `statusOf(request)` and `etagOf(request)`: await a supertest request and return its status or `ETag` header.
- `NO_ACTIONS`: the all-false `actions` object a caller who may do nothing to a note should see (publish, archive, unarchive, update, delete).
- `describe` blocks visible in the file:
  - `POST /notes`: 201 with a draft owned by the caller and a `location` header pointing at the new note. 403 for `user` and `unverified`. Another staff role (`manager`) can also create. 422 for an empty title, and a field-level 422 (`details: { field: 'title' }`) for a whitespace-only title.
  - `GET /notes and POST /notes/search`: pagination meta, owner-only listing, an admin sees all, `status` filter and `sort=title`, 422 for an invalid status, and DTO-form search by `text`.
  - `GET /notes/{id}`: owner read with an ETag. 404 for another user's note. Anonymous read of a published note. A signed-in stranger sees a published note with `NO_ACTIONS`. Anonymous callers get 404 for draft and archived notes. The owner can read their archived note. A caller with `display:Note` (the admin) can read anyone's draft. 404 for a missing id.
  - `PUT and PATCH /notes/{id}`: begins with a replace case. The rest of the file is not shown here.

## Relationships
- `../factories` (`src/modules/notes/tests/factories.ts`): `createNote` inserts notes directly with chosen `userId`, `title` and `status`. `readNote` is also imported.
- `@types` (`src/types/index.ts`): supplies the `NoteStatus` enum (draft, published, archived).
- `@tests/http` (`tests/support/http.ts`): provides `api()` (supertest client) and `authenticateAs` / `authenticateAsRole`, which return `{ user, bearer }`.
- `@tests/contract` (`tests/support/contract.ts`): imported for its side effects, to validate responses against the spec.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): the database lifecycle.
- `@tests/file-sandbox` (`tests/support/file-sandbox.ts`): `emptyFileSandbox`.
- `@tests/ids` (`tests/support/ids.ts`): `MISSING_ID`, an id nothing holds.
- `@tests/replay` (`tests/support/replay.ts`): `sendTwice`.
- `@tests/images` (`tests/support/images.ts`): `decodablePng`.
- `tests/support/api.ts` is a graph neighbor, but the visible part of the file has no direct import from it.

## Notes
- By design there are no bare 401, 403 or malformed-id cases here. The authorization sweep (`tests/contract/authorization-contract.test.ts`) covers 401 and 403 for every guarded route and role. `tests/integration/malformed-ids.test.ts` covers malformed ids. A case belongs in this file only if it checks more than the status, such as an error `code` or a row left untouched. Modules copied from this one should not add those cases back.
- Authoring (`POST /notes`) is staff-only. Customer personas (`user`, `unverified`) get 403.
- Draft and archived notes answer anonymous callers with a 404, the same as a note that doesn't exist.
