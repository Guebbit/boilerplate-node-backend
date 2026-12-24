---
source: src/modules/notes/tests/contract/api.contract.test.ts
source_sha256: 2ccf50ff82d61bce277ee19347cb340d18a265ee1632562ce292312f92b6b233
context_sha256: 97334ee9e7a9630ed28ec72099cbb4d11cfaa7243ce84536cfefe8a767c72c5d
generated_at: 2026-12-24T23:35:09.016407+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/contract/api.contract.test.ts

## Purpose
HTTP-level contract tests for the `/notes` routes, judged against `openapi.yaml`. One read is made anonymously (a published note is public). Everything else is signed in with the admin key. Behavioural rules are covered by the integration suite. These tests check that each declared response is actually reachable. Cases needing a second account (another user's note returning 404, a read-only role) are left out because the "empty tier" has one sign-in and one identity.

## Key elements
- `KEY` / `ADMIN_ID`: the admin key (`'ab'.repeat(32)`, the shortest the config accepts) and the fixed id (`000000000000000000000001`) the key's holder signs in as. `ADMIN_ID` is hard-coded because `notes` depends on no sibling module.
- `api()`: returns an agent over an app built with `NODE_ADMIN_KEY` set, via `apiWithEnv`.
- `signedIn()`: resolves `{ user: { id: ADMIN_ID }, bearer: 'Bearer <KEY>' }`.
- `createViaApi(bearer, body)`: creates a note through `POST /notes`. It throws if the status isn't 201, and returns `{ id }`.
- `aStranger()`: returns a random ObjectId hex as another owner's id.
- `statusOf()` / `etagOf()`: await a supertest request and return its status or `ETag` header.
- `A_NOTE` and `NO_ACTIONS`: a default payload, and an all-`false` set of the actions `publish`, `archive`, `unarchive`, `update` and `delete`.
- `PNG_BYTES`: a decodable PNG built in `beforeAll` with `decodablePng()`. It is used for uploads, which are digested inline when there is no broker.
- Test groups visible in the file:
  - `POST /notes`: 201 with a `location` header pointing at the new note, draft status, owned by the caller; 422 for a missing body field; a field-level 422 for a whitespace-only title.
  - `GET /notes` and `POST /notes/search`: pagination meta, an administrator seeing everyone's notes, `status` filter with `sort=title`, 422 for an invalid status, and DTO-form search by text.
  - `GET /notes/{id}`: ETag on the owner's draft read; anonymous 200 for a published note; anonymous 404 for draft or archived notes, same as for a missing one; the owner can read their archived note; `readAll:Note` can read anyone's draft; 404 for `MISSING_ID`.
  - `PUT and PATCH /notes/{id}`: PUT replaces the note and returns 422 when a required field is missing; PATCH merges and leaves omitted fields alone; a stale `If-Match` returns 412 and changes nothing, on both PATCH and DELETE.
  - The file continues past this point. Later cases are not described here.

## Relationships
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module level to set up the test database.
- `tests/support/contract.ts`: imported for its side effect (`import '@tests/contract'`), which sets up the OpenAPI contract checking.
- `tests/support/api.ts`: provides `apiWithEnv`, the app agent factory.
- `tests/support/file-sandbox.ts`: `emptyFileSandbox` runs in `afterEach`.
- `tests/support/ids.ts`: provides `MISSING_ID` for the 404 case.
- `tests/support/images.ts`: provides `decodablePng`.
- `src/modules/notes/tests/factories.ts`: `createNote` inserts notes directly into the DB with a chosen `userId`, `title` or `status`.
- `src/types/index.ts`: provides the `NoteStatus` enum (`draft`, `published`, `archived`).

## Notes
- Notes owned by "strangers" are created with `createNote` and a random `userId`. The module reads no other user's data, so only an id is needed.
- Tests that need a particular note state seed it with the `createNote` factory. Tests that check the shape the app produces use `createViaApi`.
- A fork that adds accounts is expected to bring back the multi-user cases.
