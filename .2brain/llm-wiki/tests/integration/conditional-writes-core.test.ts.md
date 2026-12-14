---
source: tests/integration/conditional-writes-core.test.ts
source_sha256: 2520aa08e1f9718acc6e61fd06cb0790ae572f865a65a3b69f404e8020668750
context_sha256: 4baeb99aa62afb35ad244c46118d652fca799dc8c50318be563f13697b2a0c99
generated_at: 2026-12-14T08:36:25.406308+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/conditional-writes-core.test.ts

## Purpose
Integration tests for conditional writes (RFC 9110 §13.1.1) on versioned rows. A read returns an `ETag`, a write may send `If-Match`, and the API answers 412 when the row changed since it was read. Notes are the only versioned resource driven here. The version is the row's `editRevision` counter, per the header comment's reference to `src/infrastructure/persistence/versioning.ts`.

## Key elements
- `resource`: a descriptor of the note resource that every case drives through:
  - `seed()` authenticates as `admin`, POSTs a note, and returns `{ path, readPath, bearer, id }`.
  - `edit(n)` builds a PATCH body whose title is `edited-n`.
  - `expected(n)` is the title that `stored` should return once edit `n` has landed.
  - `stored(id)` reads the title back through `noteModel`.
- `storedRevision(collection, id)`: reads `editRevision` directly from the raw Mongo collection through the mongoose `connection`.
- `etagOf(response)`: returns the `ETag` header and throws a `TypeError` if it is missing.
- `editPartOf(response)`: extracts the edit-counter part of the two-part ETag (`"<editRevision>.<digest>"`).
- `describe('conditional writes on a note')` covers:
  - The ETag on GET matches the stored counter, and `editRevision` is not exposed in the body.
  - The counter increases by one per edit.
  - A matching `If-Match` gives 200 and a new ETag.
  - A stale tag gives 412 with the error code `PRECONDITION_FAILED`, and the row is left unchanged.
  - Without the header, writes are unconditional and the last writer wins.
  - `*` is accepted for an existing row.
  - `garbage`, `"unclosed` and `W/"1"` all give 412.
  - Of two concurrent PATCHes carrying the same tag, exactly one gets 200 and the other 412.
- `describe('conditional DELETE on a note')`: a stale tag gives 412 and keeps the row; the current tag gives 204 and removes the row.

## Relationships
- `src/modules/notes/model.ts`: supplies `noteModel`, which the file uses to check the persisted title after writes.
- `tests/support/http.ts`: supplies `api()` for HTTP requests and `authenticateAs('admin')` for the bearer token.
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module load to prepare the test database.

## Notes
- The file is written around a single `resource` descriptor, so another versioned resource could be added by describing it the same way. Today only notes are covered.
- Version checks read the raw collection, not the model, so they see the stored `editRevision`, which the API body does not expose.
- Imports use the `@tests/*` and `@modules/*` path aliases.
