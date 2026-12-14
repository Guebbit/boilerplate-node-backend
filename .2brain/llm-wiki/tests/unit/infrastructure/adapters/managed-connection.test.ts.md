---
source: tests/unit/infrastructure/adapters/managed-connection.test.ts
source_sha256: 03cab0256477167344136291a626093fdd5d0a601cd0f2e5b9a87789e297149d
context_sha256: c892999bda70ee055635f25679ac6412d3df54ed772fed6c106ffef7d34b0e59
generated_at: 2026-12-14T09:00:50.409923+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/managed-connection.test.ts

## Purpose
Unit tests for `manageConnection`, the shared lifecycle used by optional dependencies (e.g. a Redis cache or an AMQP queue). The rules are tested once against a fake handle, with no real Redis or broker, so each dependency doesn't restate (and drift from) its own health semantics. Four properties are covered: never rejecting, never opening a second connection while one is in flight, warning once per outage, and closing cleanly even mid-open.

## Key elements
- `mockedLogger`: the mocked `logger` (via `jest.mock`), used to assert warning counts.
- `FakeHandle`: `{ id, live }` stand-in for a client or channel. Flipping `live` to `false` simulates a dead connection.
- `deferred<T>()`: a promise plus `resolve`/`reject`, used to hold a connect in flight.
- `setup()`: builds a `manageConnection<FakeHandle>` with mocked `isEnabled` (default `true`), `connect` (fresh live handle per call), and `close`. `isReady` is `handle.live`. Returns `{ connection, connect, close, isEnabled }`.
- Test groups:
  - **Switched off**: `state()` is `disabled` and nothing is opened. It stays `disabled` even after a handle had been opened, and `disabled` is not treated as a failure.
  - **Reported state**: walks `unavailable → connecting → ready → unavailable`. `connecting` means an attempt is in flight.
  - **The handle**: opened once and reused. It is replaced when no longer ready. It is reopened after `forget()` without `close` being called. Concurrent `get()` calls share one connect.
  - **Failed connect**: `get()` resolves `undefined` instead of rejecting. The next call retries. One warning is logged per outage. The latch re-arms after a successful connect. `reportUnavailable()` shares the same latch.
  - **Connect returning `undefined`**: reports `unavailable` with no warning.
  - **`stop()`**: closes and forgets the handle, so a later `get()` reconnects. It waits for an in-flight connect before closing. It calls `close(undefined)` when no handle is live. It resolves even if `close` rejects.

## Relationships
- Tests `manageConnection` from `src/infrastructure/adapters/managed-connection.ts`, using its options (`unavailableMessage`, `isEnabled`, `connect`, `isReady`, `close`) and its API (`get`, `state`, `forget`, `reportUnavailable`, `stop`).
- Mocks `logger` from `src/infrastructure/adapters/logger.ts` with `info`/`warn`/`error`/`debug` stubs. Only `warn` is asserted.

## Notes
- The mocked `logger.warn` call counts are asserted across tests. This relies on Jest mock state being reset between tests, which this file doesn't do itself, so it presumably comes from Jest config (e.g. `clearMocks`/`resetMocks`). That config is not visible here.
- `close` receives `undefined` when no handle exists. This lets adapters that open more than the handle (such as a queue holding a TCP connection under its channel) release the rest.
- The `connecting` state is the reason the file exists: it must mean "an attempt is in flight" for every dependency reporting through it.
