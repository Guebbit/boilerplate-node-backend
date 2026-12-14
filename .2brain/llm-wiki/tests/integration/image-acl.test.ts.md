---
source: tests/integration/image-acl.test.ts
source_sha256: 6a48f2a8ec254c85db66ed797ae38edf281c74b7d23649d0df4089a2fc346594
context_sha256: e54410450db203b2513782a3c92fefaa4ee95bb6cb671690c76014d0b187b4ab
generated_at: 2026-12-14T08:37:40.673658+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/image-acl.test.ts

## Purpose
Integration test, run against the real HTTP routes, that checks a client can never name a path in the image store. The attack it covers: a write sets `imageUrl` to another record's file, so the next replace or clear deletes the victim's image. Every note door that accepts an image is driven, and the key assertion is on the filesystem: the victim's file survives.

## Key elements
- `PUBLIC_DIRECTORY`: the sandbox public directory, taken from `publicDirectory()`.
- `PNG_BYTES`: a decodable PNG built in `beforeAll` via `decodablePng()`. Uploads without a broker are digested inline, so sharp must accept the bytes.
- `fileExists(url)`: checks whether a stored `/images/<name>` url still has its file under `PUBLIC_DIRECTORY`.
- `Door` / `doors`: a table of the JSON write doors, each with a name, verb, route function and a minimal valid body without `imageUrl`. The doors are `POST /notes`, `PATCH /notes/{id}` and `PUT /notes/{id}`.
- `beforeEach`: authenticates as `admin`, creates a victim note and uploads its cover via `PUT /notes/{id}/cover`, then creates the attacker's own note.
- `describe.each(doors)`: for each door, checks that:
  - a JSON body naming the victim's `imageUrl` returns 422 mentioning `imageUrl`;
  - a multipart body returns 415;
  - the victim's file survives in both cases.
- `PUT /notes/{id}/cover` test: a multipart text field `imageUrl` is ignored. The door reads only the file part, returns 200 with a new url, and the victim's file survives.
- "what stays allowed" tests:
  - omitting `imageUrl` on PATCH keeps the image;
  - a PUT that omits `imageUrl` keeps the image, because clients cannot send the current path back;
  - a multipart upload sets the image, with a url matching `/^\/images\/.+\.png$/`.

## Relationships
- `@tests/http` (`tests/support/http.ts`): provides `api()` for requests and `authenticateAs('admin')` for the bearer token and user.
- `@tests/file-sandbox` (`tests/support/file-sandbox.ts`): `emptyFileSandbox` runs in `afterEach` to clear stored files.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): `setupTestDb()` sets up the test database.
- `@tests/images` (`tests/support/images.ts`): supplies `decodablePng` and `publicDirectory`.
- `@modules/notes/tests/factories` (`src/modules/notes/tests/factories.ts`): `createNote` creates the victim and attacker notes.

## Notes
- The file sandbox's setup file (`tests/support/setup-file-sandbox.ts`) assigns the public directory before any test file's top-level code runs.
- The victim's existence is asserted in its own test ("starts from a victim that exists as an uploaded file"), because an `expect` in a hook is not attributed to a test.
- The door bodies include every field other than `imageUrl`, so a 422 can only come from the image.
