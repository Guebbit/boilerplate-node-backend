---
source: tests/unit/infrastructure/http/middlewares/rate-limit-store-clear.test.ts
source_sha256: 9123c023df868e08f8fdcd46681d481ea3ea4256370eb07655518cf697fd0012
context_sha256: 2fdb97d5d21b83fa062e8fe8311e2d720b3fadafe1197cc8e3fee815dc8c703e
generated_at: 2026-12-14T09:06:16.066630+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/rate-limit-store-clear.test.ts

## Purpose
Unit tests for `clearRateLimitCounters`, the function the e2e reset uses so that a spent rate-limit budget does not outlive the data. The tests check that deletion is scoped to the limiter's own key prefix (never a flush), that the three result statuses are returned correctly, and that the short-lived Redis client is always closed.

## Key elements
- `calls`: per-test recorder of the SCAN patterns requested, the key batches passed to `DEL`, and the number of `close()` calls.
- `connectError`: set by a case to make the fake client's `connect()` reject.
- `fakeClient()`: node-redis stand-in with `on`, `connect`, `scanIterator`, `del`, `close` and `destroy`. `scanIterator` is an async generator that yields two batches, one with two keys (`rate-limit:auth:a`, `rate-limit:payments:b`) and one empty.
- `jest.mock('redis')`: makes `createClient` return the fake client.
- `jest.mock('@infrastructure/adapters/logger')`: stubs `warn`, `error` and `info`.
- Test cases:
  - Deletes only keys matching `rate-limit:*` and returns `{ status: 'cleared', deleted: 2 }`.
  - Calls `close()` once on the client it opened.
  - With an `undefined` URL, returns `{ status: 'not-configured', deleted: 0 }` and never scans.
  - When `connect()` rejects with `ECONNREFUSED`, resolves `{ status: 'unreachable', deleted: 0 }` instead of rejecting, and still closes the client.

## Relationships
Tests `clearRateLimitCounters` from `src/infrastructure/http/middlewares/rate-limit-store.ts`. The `redis` module and the logger adapter are mocked, so no real Redis connection is made.

## Notes
- The `rate-limit:*` pattern is asserted exactly, which pins the prefix the limiter uses.
- `not-configured` is deliberately a separate status from an empty `cleared` result.
- The `scanIterator` mock has an `eslint-disable` for `require-await` because the async generator shape is the contract, since `scanIterator` is an `AsyncIterable`.
- `beforeEach` resets `calls` and `connectError`.
