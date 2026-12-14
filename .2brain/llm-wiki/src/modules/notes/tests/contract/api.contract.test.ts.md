---
source: src/modules/notes/tests/contract/api.contract.test.ts
source_sha256: 0be1af2bf759a78cb16782819bedb655b2070f157c414460635225929547ff1e
context_sha256: 4824463722e462e8c3ec7d4ae7330a3de6121b78d5db18d7598f04635a7c30db
generated_at: 2026-12-14T08:17:53.753925+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/contract/api.contract.test.ts

## Purpose
Contract tests for the `/notes` module. Every route is exercised over HTTP and checked against `openapi.yaml`, so each declared response is actually reachable. Only one read is open (a published note is readable by anyone). Everything else is signed in with the admin key. Behavioural rules are left to the integration suite.

## Key elements
- `setupTestDb()`: sets up the test database for the suite.
- `api()`: builds an agent via `apiWithEnv({ NODE_ADMIN_KEY: KEY })`, an app with the admin key configured.
- `KEY` / `ADMIN_ID`: the admin key (`'ab'.repeat(32)`, the shortest hex the config accepts) and the fixed id the key's holder signs in as. `ADMIN_ID` is hardcoded rather than imported because `notes` depends on no sibling module.
- `signedIn()`: resolves `{ user: { id: ADMIN_ID }, bearer }`, the only caller the empty tier has.
- `MALFORMED_ID`: an id that cannot be an ObjectId, which id-taking routes treat as an unknown id.
- `aStranger()`: returns a random ObjectId hex as the owner of someone else's note.
- `createViaApi(bearer, body)`: creates a note through `POST /notes`, throws on any status other than 201, and returns `{ id }`.
- `statusOf()` / `etagOf()`: helpers that resolve a supertest request to its status or its `ETag` header.
- `A_NOTE`, `NO_ACTIONS`: a default payload and an all-false actions map.
- `PNG_BYTES`: a decodable PNG, loaded in `beforeAll` for upload cases.
- `describe` blocks visible:
  - `POST /notes`: 201 with a `location` header pointing at the new note, 422 for a bad body, and a field-level 422 for a whitespace-only title.
  - `GET /notes` and `POST /notes/search`: pagination meta, admin sees all notes, status filter and sort, 422 for an invalid status, and DTO-form search.
  - `GET /notes/{id}`: owner read with an ETag, anonymous read of a published note, 404 for anonymous reads of draft or archived notes, the owner reading their own archived note, an admin reading anyone's draft, and 404 for a missing id.
  - `PUT and PATCH /notes/{id}`: full replace, 422 for an incomplete PUT, merge patch (including the `application/merge-patch+json` media type), and 412 when `If-Match` is stale.

## Relationships
- `../factories` (`createNote`): inserts notes directly with a chosen `userId` and `status`.
- `@types` (`src/types/index.ts`): supplies `NoteStatus` (`draft`, `published`, `archived`).
- `@tests/contract`: imported for its side effects, which set up the OpenAPI contract checks.
- `@tests/api` (`apiWithEnv`): supplies the HTTP agent.
- `@tests/setup-test-db`: provides `setupTestDb`.
- `@tests/file-sandbox`: `emptyFileSandbox` runs in `afterEach`.
- `@tests/ids`: provides `MISSING_ID`, a well-formed id nothing holds.
- `@tests/images`: `decodablePng` supplies upload bytes.
- `@tests/replay`: provides `sendTwice`, which is imported for use further down the file.

## Notes
- The empty tier has one sign-in and one identity. Cases that need a second person (another user's note returning 404, or a read-only role) are deliberately absent, and a fork that adds accounts would bring them back.
- The admin key may read anyone's notes, which is why a stranger's draft is readable here.
- Notes are created through the API where the app-produced payload matters, and through the factory where an arbitrary owner or status is needed.
