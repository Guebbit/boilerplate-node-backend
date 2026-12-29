---
source: src/infrastructure/adapters/managed-connection.ts
source_sha256: ecec594e7893620897688cff3404f5707ddf891212763dcccf1450529c212f06
context_sha256: 11b98cca08c8281af9de77b6ea4bf5161b84846b03a0aa3a4d8b6ce0dd05d7cd
generated_at: 2026-12-29T06:03:25.262816+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/managed-connection.ts

## Purpose
Defines the lifecycle for one optional Redis-style connection, shared by the cache adapter and the rate-limit store. An unconfigured dependency is a supported deployment, and an unreachable one is a degraded deployment. Neither may turn a request into an error. The file holds the shared rules: a memoised handle, a shared in-flight connect, a warn-once latch, a getter that resolves `undefined` instead of rejecting, a status reader and a close. Adapters supply only the parts specific to them. It deliberately has no retry timer, so recovery happens only when a caller asks for the handle again.

## Key elements
- **`manageConnection(options)`** builds a `ManagedConnection<THandle>` whose state is private to that call.
  - `get()` is the fail-open getter. It resolves `undefined` when the dependency is disabled, unconfigured or unreachable, and it never rejects.
  - `getOrThrow()` rejects instead when the dependency can't be reached or is disabled.
  - `state()` returns a `DependencyStatus` without doing any I/O.
  - `forget()` drops the memoised handle without closing it, for adapters whose handle announces its own death.
  - `reportUnavailable(error)` logs through the shared warn-once latch. Adapters call it for failures that happen outside `connect`.
  - `stop()` waits for any in-flight connect, calls `close`, swallows close errors, then resets the handle, the in-flight promise and the latch.
- **`ManagedConnectionOptions<THandle>`** is what an adapter supplies:
  - `unavailableMessage`
  - `isEnabled`
  - `connect`
  - `isReady`
  - `close`, which receives `undefined` if no handle is live
  - optional `unavailableLevel`, either `'warn'` (the default) or `'error'`
  - optional `onRecovered`
- **`unavailabilityLatch(log)`** returns `{ report, clear }`. `report` logs only the first error after a `clear`. `clear` returns whether a warning had been logged.
- **`DependencyStatus`** is the type `'ready' | 'connecting' | 'unavailable' | 'disabled'`, used by `GET /observability/health`.

## Relationships
- `cache.ts` and `limits-redis.ts` are the two adapters that use this lifecycle, each supplying its own options.
- `queue.ts` does not use `manageConnection`, because amqplib has its own recovery. It shares only `unavailabilityLatch`.
- `logger.ts` is where the latch's log callback writes: `logger.warn` or `logger.error`, depending on `unavailableLevel`.
- `dependency-health.ts` (observability) consumes `DependencyStatus` and the `state()` readers.
- `managed-connection.test.ts` is the unit test for this module.

## Notes
- `connect()` resolving `undefined` means "cannot be built". It is treated as unavailable without a warning, through an internal `NotConfigured` error.
- `getOrThrow()` rejects with that same `NotConfigured` error when the dependency is disabled.
- Concurrent callers share one `connectPromise`. It is cleared after every attempt, so the next call retries a dependency that was down.
- `onRecovered` fires only if a warning was previously logged. This is checked through `latch.clear()`.
- `state()` reports `connecting` exactly while an attempt is in flight. A handle that exists but fails `isReady` is reported as `unavailable`, or as `connecting` if an attempt is running.
- Adapters that supervise their own handle's close must call `forget()`. Their `isReady` may then simply return `true`.
- The `Stryker disable` markers around the logging block exclude it from mutation testing.
