---
source: tests/unit/infrastructure/http/middlewares/rate-limit-store-clear.test.ts
source_sha256: 9123c023df868e08f8fdcd46681d481ea3ea4256370eb07655518cf697fd0012
context_sha256: 2fdb97d5d21b83fa062e8fe8311e2d720b3fadafe1197cc8e3fee815dc8c703e
generated_at: 2026-12-14T13:49:02.286500+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/rate-limit-store-clear.test.ts

## Purpose
Unit tests for `clearRateLimitCounters`, the function the e2e reset uses so that a spent rate-limit budget does not outlive the data. The tests check the deletion scope (only the limiter's own key prefix, never a flush), the three result statuses, and that the short-lived Redis client is always closed.

## Key elements
- **`calls`**: per-test record of the SCAN patterns requested, the key batches passed to `DEL`, and the number of `close()` calls.
- **`connectError`**: when set, the fake client's `connect()` rejects with it.
- **`fakeClient()`**: a node-redis stand-in with `on`, `connect`, `scanIterator`, `del`, `close` and `destroy`. `scanIterator` is an async generator that records `MATCH` and yields two batches: `['rate-limit:auth:a', 'rate-limit:payments:b']`, then `[]`.
- **`jest.mock('redis')`**: `createClient` returns the fake client.
- **`jest.mock('@infrastructure/adapters/logger')`**: replaces the logger with `warn`, `error` and `info` mocks.
- **Test cases**:
  - Deletes only keys under the prefix and counts them. The result is `{ status: 'cleared', deleted: 2 }`, SCAN uses the pattern `rate-limit:*`, and `DEL` gets the one non-empty batch.
  - Closes the client it opened (`close` is called once).
  - With an `undefined` Redis URL, it returns `{ status: 'not-configured', deleted: 0 }` and never scans.
  - When `connect()` rejects (`ECONNREFUSED`), it resolves with `{ status: 'unreachable', deleted: 0 }` instead of rejecting, and still closes the client once.

## Relationships
- Imports `clearRateLimitCounters` from `src/infrastructure/http/middlewares/rate-limit-store.ts`, the only module under test.
- It mocks the `redis` package's `createClient` and the logger adapter, so the store's Redis and logging dependencies are faked and no real connection is made.

## Notes
- State in `calls` and `connectError` is reset in `beforeEach`.
- The empty second SCAN batch exercises the case where a batch has nothing to delete. The tests expect only one `DEL` call, so the empty batch is not deleted.
- An ESLint disable on the `scanIterator` generator marks the `async` generator as intentional, because `scanIterator` is an `AsyncIterable`.
