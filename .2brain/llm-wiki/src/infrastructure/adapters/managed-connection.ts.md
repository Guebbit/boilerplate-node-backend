---
source: src/infrastructure/adapters/managed-connection.ts
source_sha256: bb01dd9b3910866ee8e1cf54c9bc2a0d99cd7d43920ef6095f5ae4e3e36362b4
context_sha256: 2f04a5bdf823d37c2d1b72e801d75c7adcd8252e98638c50a22f668a3b62de44
generated_at: 2026-12-14T07:44:19.937595+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/managed-connection.ts

## Purpose
Defines the lifecycle for one optional Redis connection (and similar optional dependencies), shared by the cache adapter and the rate-limit store. An unconfigured dependency is a supported deployment and an unreachable one is a degraded one. Neither may turn a request into an error. The module holds the shared pieces so adapters supply only what is specific to them: a memoised handle, a shared in-flight connect, a warn-once latch, a non-rejecting getter, a status reader, and a close. It deliberately does not retry on a timer. Recovery happens on demand, when the next caller asks for the handle.

## Key elements
- **`unavailabilityLatch(log)`**: builds a warn-once latch.
  - `report(error)` logs only the first failure after a reset.
  - `clear()` resets the latch and returns whether a warning had been logged.
- **`DependencyStatus`**: `'ready' | 'connecting' | 'unavailable' | 'disabled'`, the four values used by `GET /observability/health`. `disabled` is not a failure.
- **`ManagedConnectionOptions<THandle>`**: what an adapter supplies.
  - `unavailableMessage`
  - `isEnabled`
  - `connect`: resolving `undefined` means "cannot be built", which is unavailable without a warning.
  - `isReady`
  - `close`: receives the handle, or `undefined` if none is live.
  - optional `unavailableLevel`: `'warn'` (default) or `'error'`.
  - optional `onRecovered`
- **`ManagedConnection<THandle>`**: the interface returned to adapters.
  - `get()` resolves the live handle or `undefined`, and never rejects (fail open).
  - `getOrThrow()` rejects when the dependency is disabled or unreachable (fail closed, used by the rate limiter).
  - `state()` returns a `DependencyStatus` without doing I/O.
  - `forget()` drops the memoised handle without closing it.
  - `reportUnavailable(error)` shares the latch with failures that happen outside `connect`.
  - `stop()` settles any in-flight connect, closes the handle, then resets state and the latch.
- **`manageConnection(options)`**: the factory. Its closure holds the handle, the in-flight `connectPromise` and the latch.

## Relationships
- **`logger.ts`**: imports `logger`. The latch's log callback writes `unavailableMessage` and the error through it, at warn or error level according to `unavailableLevel`.
- **`cache.ts`** and **`limits-redis.ts`**: the two Redis consumers the module is written for. The cache adapter fails open via `get`. The rate-limit store fails closed via `getOrThrow`.
- **`queue.ts`**: does not use `manageConnection`, because amqplib's own `recovery` retries the connection and re-runs `setup` after each reconnect. It shares only `unavailabilityLatch`.
- **`managed-connection.test.ts`**: the unit tests for this module.

## Notes
- `connect()` is deduplicated: concurrent callers share one `connectPromise`, which is cleared whether the attempt succeeds or fails. The next call after a failure therefore retries.
- `get()` and `state()` call `isReady(handle)` on every use, so a dead handle is reconnected rather than returned.
- An adapter whose handle reports its own death can call `forget()` from a close listener. The next `get()` then opens a fresh handle. In that case `isReady` may simply return `true`.
- When `connect()` resolves `undefined`, an internal `NotConfigured` error is thrown. It skips the warning, but `get()` still resolves `undefined` and `getOrThrow()` still rejects.
- `onRecovered` fires only if a warning was logged for the outage, because `latch.clear()` returns whether one was.
- `state()` reports `connecting` exactly while an attempt is in flight.
- `stop()` swallows close errors, since it is a shutdown path that must not raise.
- The Stryker mutation-testing directives around the log call exclude the level branching from mutation.
