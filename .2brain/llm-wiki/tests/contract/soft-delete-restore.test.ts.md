---
source: tests/contract/soft-delete-restore.test.ts
source_sha256: e4be807f8e6168dc8fe8be56b62b93eb8a4bdc1a6ba70a37c4938901640b7fd2
context_sha256: a341f34b00b90c96f64ce267637e7203b097ae66f1db19c8f52df49af712f7ee
generated_at: 2026-12-25T00:42:16.671472+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/soft-delete-restore.test.ts

## Purpose
A spec-driven contract test that checks every soft-deletable record follows the same lifecycle: soft delete, hidden from the default list, repeatable delete, restore, and hard delete. No module is listed by hand. The test finds records by scanning the OpenAPI spec for `POST …/{id}/restore` operations, so a new module that adds a restore is covered on its first run.

## Key elements
- `RESTORES`: every spec operation that is a `post` on a path matching `/<prefix>/{id}/restore`. `/account/restore` doesn't match, because it is the owner's own door and not a record's.
- `operationOn(method, path)`: looks up the spec operation for a verb and path. It throws if the spec has none.
- `notDeletedCode(operation)`: returns the single `*_NOT_DELETED` code listed under the restore's 409 response in `errorCodeIndex().listed`. It throws unless there is exactly one.
- The `describe` block has a sanity test that `RESTORES` is non-empty. It also has an `it.each` test per restore path. For each path it derives the record path (restore path minus `/restore`) and the collection path. It resolves the DELETE, `/hard` DELETE, record GET and collection list operations from the spec.
- Per-record sequence:
  1. A plain user reads the live row. The status must be 200, or 200/403 when the read requires auth. If the user can't read it, the later hidden-read check is skipped.
  2. Admin soft-deletes and gets 204. The record is absent from the default list but present under `?deleted=include` and `?deleted=only`. A plain read then gives 404.
  3. A repeat DELETE gives 204 and the record stays hidden.
  4. Restore gives 200 with the record's `id`, and the record is listed again.
  5. A second restore gives 409 with the `*_NOT_DELETED` code.
  6. `/hard` delete gives 204, and a further restore gives 404.

## Relationships
- Imports `@tests/contract` for its side effects. The helper modules below are imported through path aliases.
- `tests/support/http.ts`: provides `api()` (the request builder) and `authenticateAs('user' | 'admin')`, which returns a bearer token (and the user).
- `tests/support/setup-test-db.ts`: `setupTestDb()` prepares the test database.
- `tests/support/spec-walk.ts`: provides `listOperations`, `errorCodeIndex` and the `Operation` type, used to discover operations and error codes from the spec.
- `tests/support/spec-world.ts`: provides `seedWorld`, `buildUrl`, `prepareForDelete` and `requiredHeadersOf`. They seed the records, build URLs, ready a record for deletion and supply required headers.
- The `@tests/contract` import is presumably `tests/support/contract.ts`. `tests/support/api.ts` is listed as a neighbor, but this file doesn't visibly use it directly.

## Notes
- The world is seeded as a plain customer (`user`), so ownership is the customer's. Admin performs all deleting, restoring and listing.
- The list response is assumed to have `body.items` entries with `id`. Restore responses are assumed to have `body.id`, and errors are read from `body.errors[0].code`.
