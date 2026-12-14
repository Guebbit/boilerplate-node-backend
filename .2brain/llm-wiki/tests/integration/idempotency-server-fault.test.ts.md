---
source: tests/integration/idempotency-server-fault.test.ts
generated_at: 2026-12-14T08:37:33.350383+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/idempotency-server-fault.test.ts

## Purpose
Integration test that pins down what an `Idempotency-Key` does when the handler faults with a 500. It drives `POST /notes` (an opted-in route of the `notes` module, which remains when the shop is stripped). The middleware stores a faulted attempt like any finished one and replays it during the retention window. A retry with the same key gets the failure again without re-running the handler, and only a new key runs it. The header comment cites Stripe's v1 rule and says the frontend therefore spends a new key on any answer except a lost connection or `409 IDEMPOTENCY_IN_FLIGHT`. It references `docs/understand/idempotency.md#what-a-failure-stores`.

## Key elements
- `// requires-module: notes` — header marker declaring the module the test depends on.
- `setupTestDb()` — called at top level to set up the test database.
- `PAYLOAD` — a valid note body (`{ title, body }`).
- `bearer` / `beforeEach` — authenticates as the `admin` role before each test and keeps its bearer token.
- `send(key)` — POSTs `/notes` with the bearer and the given `Idempotency-Key` header.
- `afterEach` — calls `jest.restoreAllMocks()`.
- Test 1: `noteRepository.create` is mocked to reject once. The first request returns 500 and the repository is called once. A retry with the same key returns 500 with `idempotent-replayed: true`, the repository call count stays at 1, and exactly one idempotency record exists.
- Test 2: after a faulted request under `fault-key-2`, a request under a new key (`fault-key-3`) returns 201, and `noteRepository.count({})` is 1.

## Relationships
- `src/modules/notes/repository.ts`: the test spies on its `noteRepository.create` to simulate the fault, and uses `noteRepository.count` to check that the write landed once.
- `src/infrastructure/http/middlewares/idempotency-model.ts`: the test uses its `idempotencyRecordModel.countDocuments({})` to check that a single record was stored.
- `tests/support/http.ts`: provides `api()` (the request client) and `authenticateAsRole()` (returns the bearer token).
- `tests/support/setup-test-db.ts`: provides `setupTestDb()`.

## Notes
- The fault is injected with `mockRejectedValueOnce`, so the mock fails only the first `create` call. This is why the new-key test can succeed afterward.
- Imports use the `@tests/...`, `@modules/...` and `@infrastructure/...` path aliases.
