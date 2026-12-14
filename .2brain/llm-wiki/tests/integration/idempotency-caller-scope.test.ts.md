---
source: tests/integration/idempotency-caller-scope.test.ts
source_sha256: 0d44dd027467d0625e950de7e584f9217507b6d93cbcc9ad5fb1552e1e9d385d
context_sha256: a1cfe27bf213bf5dbfe7d5107416e6753d598e6b52edd37aecb1b75f1d8799f8
generated_at: 2026-12-14T08:37:21.866822+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/idempotency-caller-scope.test.ts

## Purpose
Integration test verifying that an `Idempotency-Key` is scoped to its caller. If a different signed-in account sends the same key and body, the request runs fresh instead of replaying the first caller's stored response. It is driven through `POST /notes` with authenticated callers, because supertest sends every request from one IP and anonymous callers could not be told apart. The file is marked `// requires-module: notes` and references `docs/understand/idempotency.md#how-it-works`.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `PAYLOAD`: the identical request body (`{ title: 'First note', body: 'Hello' }`) every caller sends, so only the caller differs.
- `KEY`: the shared `Idempotency-Key` value (`'shared-key-1'`) both callers reuse.
- Single test, "runs a second signed-in caller fresh, though the key and the body are identical":
  - Authenticates an `editor` (alice) and a `manager` (bob).
  - Each posts `/notes` with the same key and payload.
  - Expects both responses to be `201`, with no `idempotent-replayed` header on the second.
  - Expects `noteRepository.count({})` to be `2`.
  - Expects `idempotencyRecordModel.countDocuments({ key: KEY })` to be `2`, one stored record per caller.

## Relationships
- `tests/support/setup-test-db.ts`: provides `setupTestDb` (imported via the `@tests/setup-test-db` alias) for test database setup.
- `tests/support/http.ts`: provides `api()` (the supertest client) and `authenticateAsRole()` (returns a caller with a `.bearer` Authorization value).
- `src/modules/notes/repository.ts`: provides `noteRepository`, whose `count` is used to confirm both requests actually created a note.
- `src/infrastructure/http/middlewares/idempotency-model.ts`: `idempotencyRecordModel` is queried directly to confirm separate stored records exist for the same key.

## Notes
- The assertion is on observable behavior (the replay header and the persisted counts), not on how the middleware derives its scope.
- Anonymous callers are deliberately not tested, since they share one IP under supertest.
