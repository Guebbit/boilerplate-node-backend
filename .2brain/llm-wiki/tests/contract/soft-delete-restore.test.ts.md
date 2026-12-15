---
source: tests/contract/soft-delete-restore.test.ts
generated_at: 2026-12-14T12:51:23.337349+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/soft-delete-restore.test.ts

## Purpose
A spec-driven contract test that checks every soft-deletable record follows the same lifecycle: soft delete, hidden from lists, repeatable delete, restore, and hard delete. It lists no modules. It finds records from the OpenAPI spec, where each `POST …/{id}/restore` names one. A module that adds a restore endpoint is covered on its first run.

## Key elements
- **`RESTORES`**: every `post` operation in the spec whose path matches `/<segments>/{id}/restore`. The regex excludes `/account/restore`, which is the owner's own door and not a record's.
- **`operationOn(method, path)`**: finds the spec operation for a verb and path. It throws if the spec has none.
- **`notDeletedCode(operation)`**: reads the restore's listed 409 error codes from `errorCodeIndex()`. It requires exactly one code ending in `_NOT_DELETED` and returns it, or throws.
- **Guard test**: asserts that at least one restore operation was found.
- **`it.each(RESTORES)` lifecycle test**: derives the record path, collection path, and the DELETE, `/hard`, GET and list operations from the restore path. It seeds a world as a plain `user`, and an `admin` does the deleting and restoring. The steps are:
  1. The plain user reads the live row. Status 200 is expected, or 200/403 when the read requires auth. A record the user cannot read is not checked again later.
  2. The admin soft-deletes and gets 204. The record is absent from the default list but present under `?deleted=include` and `?deleted=only`. A readable plain user then gets 404.
  3. A repeat DELETE returns 204 and the record stays hidden.
  4. Restore returns 200 with the record's `id`, and the record is listed again.
  5. A second restore returns 409 with the `*_NOT_DELETED` code.
  6. A hard delete returns 204, after which restore returns 404.

## Relationships
- Imports `@tests/contract`, `@tests/http` (`api`, `authenticateAs`), `@tests/setup-test-db` (`setupTestDb`), `@tests/spec-walk` (`listOperations`, `errorCodeIndex`, `Operation`) and `@tests/spec-world` (`buildUrl`, `prepareForDelete`, `requiredHeadersOf`, `seedWorld`). These are the neighbors in `tests/support/`.
- `spec-walk` supplies the spec's operations and error-code index. `spec-world` seeds data and builds URLs and headers. `http` supplies the supertest-style client and the user and admin bearers. `setup-test-db` prepares the test database.
- `tests/support/api.ts` is a graph neighbor, but this file does not import it directly.

## Notes
- The "plain customer" world means the record is seeded under the customer's own ownership, while the admin performs the mutations.
- `prepareForDelete(recordPath, world)` runs before the first DELETE.
- The 409 code is looked up from the spec's listed errors. It is not hard-coded.
- The header comment references `docs/build/contract-testing.md#file-map` for further background.
