---
source: tests/unit/infrastructure/adapters/managed-connection.test.ts
generated_at: 2026-12-14T13:43:03.602253+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/managed-connection.test.ts

## Purpose
Unit tests for `manageConnection`, the shared lifecycle wrapper used by optional dependencies (e.g. a Redis cache, an AMQP queue). The tests run against a fake handle, so no Redis or broker is needed. They exist so the lifecycle rules are tested once instead of being restated per dependency. The header names four load-bearing properties: it never rejects, it never opens a second connection while one is in flight, it warns once per outage, and it closes on shutdown even when the handle is mid-open.

## Key elements
- **`mockedLogger`**: `jest.mocked(logger)`. The logger module is replaced with `jest.fn()` stubs so tests can assert on what was logged.
- **`FakeHandle`**: `{ id, live }`. `id` tells handles apart, and `live` is what `isReady` reads. Tests set `live = false` to simulate a dead handle.
- **`deferred<T>()`**: returns a promise with its `resolve` and `reject`, so a test can hold a connect open mid-flight.
- **`setup()`**: builds a `manageConnection<FakeHandle>` with mocked `connect`, `close` and `isEnabled`. By default `connect` yields a fresh live handle with an incrementing id, and `isEnabled` returns true. It returns `{ connection, connect, close, isEnabled }`.
- **Test groups** (`describe` blocks):
  - *Switched off*: `state()` is `disabled` and `connect` is never called. It stays `disabled` even after a handle was opened while enabled.
  - *Reported state*: `unavailable → connecting → ready → unavailable`. `connecting` means an attempt is in flight.
  - *The handle*:
    - It is opened once and reused.
    - It is replaced once `isReady` turns false.
    - `forget()` causes a reopen without calling `close`.
    - Concurrent `get()` calls share one connect.
  - *Failing connect*:
    - `get()` resolves `undefined` instead of rejecting.
    - The next call retries.
    - Only one warning is logged per outage.
    - The warning re-arms after a successful connect.
    - `reportUnavailable()` shares the same warning latch.
  - *Declining connect*: `connect` resolving `undefined` gives `unavailable` with no warning.
  - *`stop()`*:
    - It closes the handle and forgets it, so a later `get()` reconnects.
    - It waits for an in-flight connect before closing.
    - It calls `close(undefined)` when no handle is live.
    - It resolves even if `close` rejects.

## Relationships
- Tests `manageConnection` from `src/infrastructure/adapters/managed-connection.ts`. The options it uses are `unavailableMessage`, `isEnabled`, `connect`, `isReady` and `close`. The returned API it exercises is `get`, `state`, `forget`, `reportUnavailable` and `stop`.
- Mocks the `logger` export from `src/infrastructure/adapters/logger.ts` with `jest.fn()` stubs (`info`, `warn`, `error`, `debug`), then asserts on the mocked logger to verify warn-once behavior.

## Notes
- `disabled` is deliberately not treated as a failure, because deployments without Redis are supported.
- The `stop()` tests use a deferred connect to check the ordering. `close` must not run until the in-flight connect settles.
- The mocked logger is not reset in this file. The mock call counts are asserted as absolute values (`toHaveBeenCalledTimes(1)`), so this relies on jest config (e.g. `clearMocks`/`resetMocks`) that is not visible here.
- A comment on the `close(undefined)` test notes that an adapter may open more than the handle (for example a TCP connection under a channel), so `close` is still called when no handle is live.
