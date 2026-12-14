---
source: tests/integration/ephemeral-mongod.test.ts
source_sha256: d68206997d64e9ea86d6093254b463dc6ea1d8015e66518b08731ef1d856da4b
context_sha256: 3c5d9a45cf7ae02696026d35642d1f5f98b61bebddff518e9e0e8f16f9fd7df8
generated_at: 2026-12-14T08:37:03.503436+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/ephemeral-mongod.test.ts

## Purpose
Jest tests for the port-race handling in `startInProcessMongod`. When `mongodb-memory-server` picks a port that another process grabs before the server binds, the adapter is expected to retry once. These tests pin down that retry behavior and its limits, without starting a real MongoDB.

## Key elements
- `PORT_TAKEN`: an `Error('Port "41035" already in use')`, standing in for the library's port-conflict rejection.
- `fakeServer`: a minimal stub with only `getUri()` (returns `mongodb://127.0.0.1:1/`) and `stop()`, the two members the adapter reads.
- `afterEach`: calls `jest.restoreAllMocks()` so spies don't leak between tests.
- Test cases in `describe('startInProcessMongod port race')`:
  - **Retries once and returns the second server**: `MongoMemoryReplSet.create` rejects with `PORT_TAKEN`, then resolves with `fakeServer`. Expects `started.uri` to equal the fake URI and `create` to be called twice.
  - **Exits when the retry fails too**: `create` always rejects with `PORT_TAKEN`. Expects `create` to be called twice and `process.exit(1)`.
  - **Does not retry another failure**: `create` rejects with `Error('boom')`. Expects `create` to be called only once.

## Relationships
- Imports `startInProcessMongod` from `scenarios/support/ephemeral-mongod.ts` (via the `@scenarios/support/ephemeral-mongod` alias). This is the unit under test, and it is called with `undefined`.
- Imports `asStub` from `tests/support/stub.ts` (via the `@tests/stub` alias). It is used to cast `fakeServer` to `MongoMemoryReplSet` for the mocked `create` result.

## Notes
- The tests spy on the external `mongodb-memory-server` `MongoMemoryReplSet.create`, so no real server is started.
- `process.exit` is mocked to a no-op in the failure tests, so `startInProcessMongod` returns normally and the test can continue to its assertions.
- The "exits" and "does not retry" tests don't check the resolved value, only the call counts and the exit call.
