---
source: tests/integration/idempotency-server-fault.test.ts
source_sha256: b822982a8a8625f473849bbae2336b9e336398e9d42e88517f2fdc62d1b01724
context_sha256: a1cfe27bf213bf5dbfe7d5107416e6753d598e6b52edd37aecb1b75f1d8799f8
generated_at: 2026-12-19T04:43:00.892744+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/idempotency-server-fault.test.ts

## Purpose
Integration test that pins down what an `Idempotency-Key` does after a handler faults with a 500. It drives `POST /notes`, an opted-in route of the `notes` module. The middleware stores every finished attempt, server faults included, and replays it during the retention window. A retry under the same key re-sends the failure without re-running the handler. Only a new key runs the handler again. The header comment ties this to Stripe's v1 rule and to why the frontend spends a key on any answer except a lost connection or `409 IDEMPOTENCY_IN_FLIGHT`. It points to `docs/understand/idempotency.md#what-a-failure-stores`.

## Key elements
- `// requires-module: notes`: marker at the top of the file saying the test needs the `notes` module.
- `setupTestDb()`: called at module level to set up the test database.
- `PAYLOAD`: a valid note body (`{ title: 'First note', body: 'Hello' }`).
- `bearer` / `beforeEach`: before each test, authenticates as `admin` via `authenticateAsRole` and keeps the bearer token.
- `send(key)`: posts `PAYLOAD` to `/notes` with the bearer token and the given `Idempotency-Key`.
- `afterEach`: calls `jest.restoreAllMocks()` so spies don't leak between tests.
- Test 1: mocks `noteRepository.create` to reject once and sends under `fault-key-1`. It expects a 500 and one `create` call. The retry under the same key must return 500 with `idempotent-replayed: true`. `create` must still have been called once, and exactly one idempotency record must exist.
- Test 2: after a faulted attempt under `fault-key-2`, sends under `fault-key-3`. It expects a 201 and exactly one note in the repository.

## Relationships
- `src/modules/notes/repository.ts`: the test imports `noteRepository` from here. It spies on `create` to inject the fault and count handler runs, and uses `count` to check that the write landed once.
- `src/infrastructure/http/middlewares/idempotency-model.ts`: the test imports `idempotencyRecordModel` from here. It uses `countDocuments({})` to check that the failed attempt was stored as a single record.
- `tests/support/http.ts` (imported as `@tests/http`): provides `api()` and `authenticateAsRole`.
- `tests/support/setup-test-db.ts` (imported as `@tests/setup-test-db`): provides `setupTestDb`.

## Notes
- The fault is injected with `mockRejectedValueOnce`, so only the first `create` call fails. In test 2, the success under the new key relies on that.
- Replay is detected through the `idempotent-replayed` response header. "Handler didn't run" is proven by `create`'s call count, not by response content.
