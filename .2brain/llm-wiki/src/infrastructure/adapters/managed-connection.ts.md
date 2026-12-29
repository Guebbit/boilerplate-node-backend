---
source: src/infrastructure/adapters/managed-connection.ts
source_sha256: ecec594e7893620897688cff3404f5707ddf891212763dcccf1450529c212f06
context_sha256: 2f04a5bdf823d37c2d1b72e801d75c7adcd8252e98638c50a22f668a3b62de44
generated_at: 2026-12-29T05:16:12.863207+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/managed-connection.ts

## Purpose
Defines the lifecycle for one optional Redis-style connection, shared by the cache adapter and the rate-limit store. An unconfigured dependency is a supported deployment and an unreachable one is a degraded deployment. Neither may turn a request into an error. The module holds the shared pieces: a memoised handle, a shared in-flight connect, a warn-once latch, a getter that resolves `undefined` instead of rejecting, a health-status reader and a close. Adapters supply only how to open, check and close. It does not retry on a timer. Recovery happens on demand, when the next `get()` call finds the connection down.

## Key elements
- **`manageConnection(options)`** builds a `ManagedConnection<THandle>` from `ManagedConnectionOptions`. It keeps one memoised `handle` and one in-flight `connectPromise` per call.
- **`ManagedConnectionOptions`** is what an adapter supplies:
  - `unavailableMessage`
  - `isEnabled`
  - `connect`, where resolving `undefined` means "cannot be built" and logs no warning
  - `isReady`
  - `close`, which receives `undefined` if no handle is live
  - `unavailableLevel`, which is `'warn'` by default or `'error'`
  - `onRecovered`
- **`ManagedConnection`** is the returned lifecycle:
  - `get()` never rejects. It returns `undefined` when the dependency is disabled, unconfigured or unreachable.
  - `getOrThrow()` rejects instead of resolving `undefined`.
  - `state()` does no I/O. It returns `disabled` if not enabled, `ready` if a live handle exists, `connecting` if an attempt is in flight, and otherwise `unavailable`.
  - `forget()` drops the memoised handle without closing it. An adapter whose handle announces its own death uses this.
  - `reportUnavailable(error)` logs through the shared latch.
  - `stop()` waits for any in-flight connect, calls `close`, swallows close errors, then resets the handle, the in-flight promise and the latch.
- **`unavailabilityLatch(log)`** is a warn-once latch with `report(error)` and `clear()`. `clear()` returns whether a warning had been logged. It is exported separately so other modules can reuse it.
- **`DependencyStatus`** is the type `'ready' | 'connecting' | 'unavailable' | 'disabled'`, used by `GET /observability/health`.

## Relationships
- **`logger.ts`** is imported for the outage message. It is logged with `logger.warn` or `logger.error` depending on `unavailableLevel`.
- **`cache.ts`** and **`limits-redis.ts`** are the two Redis adapters this module serves. Each supplies its own open, check and close logic and drives its public functions from the resulting lifecycle.
- **`queue.ts`** (RabbitMQ) does not use `manageConnection`. It shares only `unavailabilityLatch`. amqplib's own `recovery` retries the connection forever and re-runs `setup` after each reconnect, which this module cannot do.
- **`managed-connection.test.ts`** is the unit test for this module.

## Notes
- Concurrent callers share one connect attempt. `connectPromise` is cleared in `finally` after success or failure, so the next call can retry.
- A `connect()` that resolves `undefined` throws an internal `NotConfigured` error. It counts as unavailable without a warning and does not arm the latch.
- When a connect succeeds, `onRecovered` fires only if the latch had actually warned, so a silent outage gets no recovery message.
- `isReady` is checked before every reuse. A dead handle triggers a reconnect rather than being returned.
- `stop()` never raises, because shutdown must not fail.
- The logging branch is wrapped in `Stryker disable` comments, so mutation testing skips it.
- `disabled` is deliberately not a failure status.
