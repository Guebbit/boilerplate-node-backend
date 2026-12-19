---
source: tests/contract/soft-delete-restore.test.ts
generated_at: 2026-12-19T06:28:21.577763+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/soft-delete-restore.test.ts

## Purpose
A spec-driven contract test that checks every soft-deletable record follows the same lifecycle: soft delete, hidden from lists, repeatable delete, restore, and hard delete. No module is listed by hand. The test finds records from the OpenAPI spec, where each `POST …/{id}/restore` names one. A module that adds a restore later is covered on its first run.

## Key elements
- `RESTORES`: every spec operation that is `post` with a path matching `/<non-templated>/{id}/restore`. This excludes `/account/restore`, which belongs to the owner and not to a record.
- `operationOn(method, path)`: finds the spec operation for a verb and path. It throws if the spec has none.
- `notDeletedCode(operation)`: reads the operation's listed 409 error codes from `errorCodeIndex()`. It requires exactly one ending in `_NOT_DELETED` and throws otherwise.
- A sanity test that asserts at least one restore operation exists.
- A `it.each` test per restore path. It derives the record path, the collection path, and the DELETE, `/hard`, GET and list operations from the spec. It seeds a world as a plain `user`, and an `admin` does the deleting and restoring. The steps are:
  1. A plain user reads the live record. The expected status is 200, or 200 or 403 if the read requires auth. A 403 marks the record as not readable by that user.
  2. Admin DELETE returns 204. The record is absent from the default list but present under `?deleted=include` and `?deleted=only`. A plain read then returns 404, or the read is skipped if the user could not read it.
  3. A repeat DELETE returns 204 and the record stays hidden.
  4. Restore returns 200 with the same `id`, and the record is back in the list.
  5. A second restore returns 409 with the `*_NOT_DELETED` code.
  6. A `/hard` delete returns 204, and a further restore returns 404.

## Relationships
- `@tests/contract` is imported for its side effects only.
- `tests/support/http.ts` provides `api()` and `authenticateAs('user' | 'admin')`.
- `tests/support/setup-test-db.ts` provides `setupTestDb()`, which is called at module load.
- `tests/support/spec-walk.ts` provides `listOperations`, `errorCodeIndex` and the `Operation` type. These are how the test discovers records and error codes from the spec.
- `tests/support/spec-world.ts` provides `seedWorld`, `buildUrl`, `prepareForDelete` and `requiredHeadersOf`. They seed the record, build its URL, make it deletable and supply the required headers.
- `tests/support/api.ts` is a graph neighbor, but this file does not import it directly.

## Notes
- Each record needs a spec-declared `DELETE {id}`, `DELETE {id}/hard`, `GET {id}` and `GET` collection. If one is missing, `operationOn` throws and the test fails.
- The list response is assumed to be `{ items: [{ id }] }`.
- The record id is taken from the last segment of the URL that `buildUrl` builds for the seeded world.
- The file's header comment points to `docs/build/contract-testing.md#file-map` for background.
