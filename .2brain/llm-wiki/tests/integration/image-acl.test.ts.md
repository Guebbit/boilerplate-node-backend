---
source: tests/integration/image-acl.test.ts
source_sha256: 10cbc1427b5c37fc42a8499043ae3581fd6750c73cb76ec0a038e578aa968d3b
context_sha256: 8f13567af88ea502ea8db477444582c58fc21fee1d02ffd02c5c137cdaf03c9b
generated_at: 2026-12-14T13:09:33.263961+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/image-acl.test.ts

## Purpose
Integration test guarding the rule that a client may never name a path in the image store. Without it, a write could set `imageUrl` to another record's file, and the next replace or clear would delete the victim's image. The test drives every write route that accepts an image, over the real HTTP routes, in both JSON and multipart encodings. Its key assertion is on the filesystem: the victim's file must survive.

## Key elements
- `PUBLIC_DIRECTORY` / `fileExists(url)`: resolves a stored `/images/<name>` url against the sandbox public directory and checks that the file is still on disk.
- `PNG_BYTES`: a decodable PNG built in `beforeAll`. Uploads without a broker are digested inline, so the image must be valid for sharp.
- `Door` interface and `doors` table: describe each write route with its name, method, route builder, caller role (`user` or `admin`) and a minimal valid body without `imageUrl`. That way a 422 can only come from the image. The routes covered are:
  - `PATCH /account`
  - `PUT /account`
  - `POST /users`
  - `PATCH /users/{id}`
  - `PUT /users/{id}`
- `send(door, encoding, imageUrl)`: builds the request with the right bearer token. It sends JSON, or multipart with body values stringified (objects via `JSON.stringify`) and `imageUrl` as a text field.
- `beforeEach`: seeds the `en` locale, authenticates as admin and user, and creates a "victim" user through multipart upload. It records the victim's `imageUrl` and the create status.
- `describe.each(doors)` with `it.each(['json','multipart'])`: expects a 422 whose body mentions `imageUrl`, and expects the victim's file to still exist.
- `what stays allowed` group:
  - `imageUrl: null` removes the record's own image and deletes that file, but not the victim's.
  - Omitting `imageUrl` leaves the image alone.
  - A PUT without `imageUrl` keeps the image, and an explicit null clears it.
  - A multipart upload sets the image (the url matches `/images/….png`).

## Relationships
- `tests/support/http.ts` supplies `api()` (the request client) and `authenticateAs()`.
- `tests/support/setup-test-db.ts`: `setupTestDb()` sets up the test database.
- `tests/support/file-sandbox.ts`: `emptyFileSandbox` runs in `afterEach` to clear stored files.
- `tests/support/images.ts` supplies `decodablePng()` and `publicDirectory()`.
- `src/modules/locales/tests/factories.ts`: `givenLocale('en')` seeds the locale each test needs.
- `tests/support/api.ts` is a graph neighbor, but this file doesn't import it directly.

## Notes
- The premise check (victim was created with 201 and the file exists) is its own `it`, because an `expect` inside a hook isn't attributed to a test.
- `publicDirectory()` is assigned by the file-sandbox setup before any test file's top-level code runs.
- A PUT cannot send the current path back, so omitting `imageUrl` has to keep the image. Only an explicit `null` removes it.
