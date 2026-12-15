---
source: tests/integration/idempotency-server-fault.test.ts
source_sha256: 510bf1be8b6abf8d36544d1e260d88d133a32d2b278c65cb48fb08dff374bc39
context_sha256: be47a41aaabdd3ddcdd6f11d78718b0cf8634e98ca0778b54fd8f0f236c2aac2
generated_at: 2026-12-14T13:09:22.651048+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/idempotency-server-fault.test.ts

## Purpose
Integration test that pins down what an `Idempotency-Key` does after the handler faults with a 500. It drives `POST /notes`, an idempotency-opted-in route of the `notes` module (which stays when the shop module is stripped). The middleware stores every finished attempt, server faults included, and replays it, so a retry under the same key re-sends the failure without re-running the handler. Only a new key runs the handler again. This is Stripe's v1 rule. The file's docs link it to `docs/understand/idempotency.md#what-a-failure-stores`.

## Key elements
- `// requires-module: notes`: a header marker saying the test needs the `notes` module.
- `PAYLOAD`: a valid note body (`title`, `body`) used for every request.
- `bearer` and the `beforeEach` hook: authenticate as the `editor` role before each test. The comment says there is one account per test because a second account at the same address is refused.
- `send(key)`: `POST /notes` with the bearer and the given `Idempotency-Key`.
- `afterEach`: calls `jest.restoreAllMocks()` to undo the spy.
- Test 1 (same key): `noteRepository.create` is mocked to reject once. The first call returns 500 and the repository is reached once. The retry returns 500 with `idempotent-replayed: true`, `create` is still called only once, and `idempotencyRecordModel` holds exactly one record.
- Test 2 (new key): after a faulted attempt under one key, a second key returns 201 and `noteRepository.count({})` is 1, so the write lands once.

## Relationships
- `src/infrastructure/http/middlewares/idempotency-model.ts`: provides `idempotencyRecordModel`. The test uses it to count stored records and confirm the 500 was persisted as a single record.
- `src/modules/notes/repository.ts`: provides `noteRepository`. `create` is spied on and forced to fail to simulate a fault, and the test calls `count` to check how many notes were written.
- `tests/support/api.ts` and `tests/support/http.ts`: provide the `api()` request helper and `authenticateAsRole`. The test imports them through the `@tests/http` alias.
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module scope to set up the test database. It is imported via the `@tests/setup-test-db` alias.

## Notes
- The mock uses `mockRejectedValueOnce`. In test 2 the second request succeeds because the mock is spent, not because of any other change.
- The file's header comment says the frontend spends a new key on any answer except a lost connection or `409 IDEMPOTENCY_IN_FLIGHT`.
