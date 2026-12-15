---
source: tests/integration/idempotency-caller-scope.test.ts
source_sha256: 0d44dd027467d0625e950de7e584f9217507b6d93cbcc9ad5fb1552e1e9d385d
context_sha256: be47a41aaabdd3ddcdd6f11d78718b0cf8634e98ca0778b54fd8f0f236c2aac2
generated_at: 2026-12-14T13:09:15.515538+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/idempotency-caller-scope.test.ts

## Purpose
An integration test that checks that an `Idempotency-Key` is scoped to its caller. If a second signed-in caller sends the same key and body, the request runs fresh. It is not treated as a replay of the first caller's stored response. The test goes through `POST /notes` with authenticated accounts, because supertest sends every request from one IP and anonymous callers could not be told apart. The file is tagged `// requires-module: notes`.

## Key elements
- `PAYLOAD`: the one request body (`{ title: 'First note', body: 'Hello' }`) that every caller sends, so only the caller differs.
- `KEY`: the shared `Idempotency-Key` value (`'shared-key-1'`) that every caller reuses.
- `setupTestDb()`: called at module level to prepare the test database.
- The single test, "runs a second signed-in caller fresh, though the key and the body are identical":
  - It authenticates an `editor` (alice) and a `manager` (bob) with `authenticateAsRole`.
  - Each posts to `/notes` with the same key and payload.
  - It expects both responses to have status 201.
  - It expects the second response to have no `idempotent-replayed` header.
  - It expects `noteRepository.count({})` to be 2.
  - It expects `idempotencyRecordModel.countDocuments({ key: KEY })` to be 2, so each caller has a separate record.

## Relationships
- `src/infrastructure/http/middlewares/idempotency-model.ts`: supplies `idempotencyRecordModel`. The test queries it directly to confirm one stored record per caller for the same key.
- `src/modules/notes/repository.ts`: supplies `noteRepository`. The test uses it to confirm that both requests created a note.
- `tests/support/api.ts` and `tests/support/http.ts`: provide the `api()` supertest helper and `authenticateAsRole`. The test imports them through the `@tests/http` alias.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`, imported through the `@tests/setup-test-db` alias.

## Notes
- Anonymous callers are deliberately not used. They share one IP under supertest, so the test uses account ids to tell callers apart.
- The test only covers the case where the key and body are identical and the callers differ. It does not check the same-caller replay path.
- The module doc references `docs/understand/idempotency.md#how-it-works` for the underlying design.
