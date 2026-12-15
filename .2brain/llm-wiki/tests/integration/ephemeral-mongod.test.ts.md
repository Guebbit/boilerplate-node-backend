---
source: tests/integration/ephemeral-mongod.test.ts
source_sha256: d68206997d64e9ea86d6093254b463dc6ea1d8015e66518b08731ef1d856da4b
context_sha256: 3c5d9a45cf7ae02696026d35642d1f5f98b61bebddff518e9e0e8f16f9fd7df8
generated_at: 2026-12-14T13:08:20.110393+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/ephemeral-mongod.test.ts

## Purpose
Jest tests for the port-race handling in `startInProcessMongod`. The library picks a port for the in-memory MongoDB replica set, and that port can be taken before the server binds it. The tests check that the adapter retries once in that case and does not retry other failures.

## Key elements
- `PORT_TAKEN`: an `Error('Port "41035" already in use')`, which stands in for the library's rejection when its chosen port was taken.
- `fakeServer`: a stub server with only `getUri()` (returns `mongodb://127.0.0.1:1/`) and `stop()`, the two members the adapter reads.
- `afterEach`: calls `jest.restoreAllMocks()` so spies don't leak between tests.
- Test cases in `describe('startInProcessMongod port race')`:
  - **Retries once and returns the second server.** `MongoMemoryReplSet.create` rejects once with `PORT_TAKEN`, then resolves with `fakeServer`. The result's `uri` is the fake URI and `create` is called twice.
  - **Exits when the retry fails too.** `create` always rejects with `PORT_TAKEN`. `create` is called twice and `process.exit` is called with `1`.
  - **Does not retry another failure.** `create` rejects with `Error('boom')`. `create` is called once. `process.exit` is mocked, but the test doesn't assert on it.

## Relationships
- Imports `startInProcessMongod` from `@scenarios/support/ephemeral-mongod` (`scenarios/support/ephemeral-mongod.ts`), which is the code under test. It is called with `undefined`.
- Imports `asStub` from `@tests/stub` (`tests/support/stub.ts`). The test uses it to cast `fakeServer` to `MongoMemoryReplSet` without building a full instance.

## Notes
- The tests spy on `MongoMemoryReplSet.create` from `mongodb-memory-server`, so no real MongoDB process starts.
- `process.exit` is mocked as a no-op, so `startInProcessMongod` returns normally after "exiting" in the failure tests.
- Despite the `integration` directory, every test mocks the library, so none of them start a real server.
