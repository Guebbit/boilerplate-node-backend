---
source: tests/unit/infrastructure/adapters/managed-connection.test.ts
source_sha256: 03cab0256477167344136291a626093fdd5d0a601cd0f2e5b9a87789e297149d
context_sha256: c892999bda70ee055635f25679ac6412d3df54ed772fed6c106ffef7d34b0e59
generated_at: 2026-12-19T06:34:57.452366+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/managed-connection.test.ts

## Purpose
Unit tests for `manageConnection`, the shared lifecycle wrapper used by optional dependencies (e.g. a Redis cache and an AMQP queue). The rules are tested once against a fake handle, with no real Redis or broker. This keeps each dependency from stating its own health rules and drifting from the others. The header names four load-bearing properties: never rejecting, no second connection while one is in flight, one warning per outage, and closing on shutdown even mid-open.

## Key elements
- **`mockedLogger`**: the mocked `logger` (`info`/`warn`/`error`/`debug` as `jest.fn()`), used to assert warning counts.
- **`FakeHandle`**: `{ id, live }`. `id` tells handles apart, and `live` is what the fake `isReady` reads.
- **`deferred<T>()`**: returns a promise plus its `resolve`/`reject`. Tests use it to hold a connect open mid-flight.
- **`setup()`**: builds a `manageConnection<FakeHandle>` with mocked `connect`, `close` and `isEnabled`. By default `connect` returns a fresh live handle, `isEnabled` returns true, and `isReady` reads `handle.live`. It returns `{ connection, connect, close, isEnabled }`.
- **Test groups**:
  - *Switched off*: state is `disabled` and nothing is opened. It stays `disabled` even after a handle was opened while enabled. `disabled` is deliberately not a failure.
  - *Reported state*: `unavailable → connecting → ready → unavailable`. `connecting` means only that an attempt is in flight.
  - *The handle*:
    - It is opened once and reused.
    - It is replaced when `isReady` turns false.
    - It is re-opened after `forget()` without `close` being called.
    - Concurrent `get()` calls share one connect.
  - *Failed connect*:
    - `get()` resolves `undefined` instead of rejecting.
    - The next call retries.
    - Only one warning is logged per outage.
    - The warning re-arms after a successful connect.
    - `reportUnavailable()` shares the same latch.
  - *Declined connect*: `connect` resolving `undefined` gives `unavailable` with no warning.
  - *`stop()`*:
    - It closes the live handle and forgets it, so a later `get()` reconnects.
    - It waits for an in-flight connect before closing.
    - It calls `close(undefined)` when no handle is live.
    - It resolves even if `close` rejects.

## Relationships
- Imports `manageConnection` from `src/infrastructure/adapters/managed-connection.ts`. This is the unit under test. The tests exercise its `get`, `state`, `forget`, `reportUnavailable` and `stop` methods and its `unavailableMessage`, `isEnabled`, `connect`, `isReady` and `close` options.
- Imports `logger` from `src/infrastructure/adapters/logger.ts` and replaces it with a mock, so warn-once behaviour can be asserted.

## Notes
- `close` is called with `undefined` rather than skipped when no handle exists. An adapter that opened more than the handle can then still release it.
- The warning is latched rather than disabled. A later outage after a successful connect warns again.
- Recovery is traffic-driven: a failed connect is retried only when the next `get()` arrives.
