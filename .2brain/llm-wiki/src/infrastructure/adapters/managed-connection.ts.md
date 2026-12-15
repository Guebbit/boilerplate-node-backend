---
source: src/infrastructure/adapters/managed-connection.ts
source_sha256: bb01dd9b3910866ee8e1cf54c9bc2a0d99cd7d43920ef6095f5ae4e3e36362b4
context_sha256: 11b98cca08c8281af9de77b6ea4bf5161b84846b03a0aa3a4d8b6ce0dd05d7cd
generated_at: 2026-12-14T10:34:57.605482+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/managed-connection.ts

## Purpose
Defines the lifecycle for one optional Redis-style dependency, shared by the cache adapter and the rate-limit store. Unconfigured is a supported deployment and unreachable is a degraded one, and neither may turn a request into an error. The file centralises the memoised handle, shared in-flight connect, warn-once latch, fail-open getter, status reader and close, so each adapter supplies only its own open, check and close logic. It does not retry on a timer. Recovery happens on demand, when the next call arrives.

## Key elements
- `manageConnection(options)`: builds a `ManagedConnection<THandle>` whose state (handle, in-flight connect promise, latch) is private to each call.
  - `get()`: resolves the live handle, or `undefined` if the dependency is disabled, unconfigured or unreachable. It never rejects.
  - `getOrThrow()`: rejects when the dependency is unavailable. It exists for callers that must fail closed, such as the rate limiter.
  - `state()`: returns a `DependencyStatus` without doing any I/O.
  - `forget()`: drops the memoised handle without closing it. Adapters call it from a close listener, and the next `get()` reconnects.
  - `reportUnavailable(error)`: logs through the shared warn-once latch. It is meant for failures that happen outside `connect`, such as `error` events or a command rejected mid-publish.
  - `stop()`: waits for any in-flight connect, calls `close`, swallows close errors, then clears the handle, the connect promise and the latch.
- `ManagedConnectionOptions<THandle>`: the adapter-supplied pieces.
  - `unavailableMessage`
  - `isEnabled`
  - `connect`
  - `isReady`
  - `close`
  - `unavailableLevel` (default `'warn'`, or `'error'`)
  - `onRecovered`
- `unavailabilityLatch(log)`: a standalone warn-once latch with `report(error)` and `clear()`. `clear()` returns whether a warning had been logged.
- `DependencyStatus`: `'ready' | 'connecting' | 'unavailable' | 'disabled'`, the four values used by `GET /observability/health`.

## Relationships
- **`logger.ts`**: the only import. The latch's log callback writes the outage message through the logger, at warn or error level depending on `unavailableLevel`.
- **`cache.ts` and `limits-redis.ts`**: the adapters this module is written for. The cache uses the fail-open `get()`. The rate-limit store is the caller that needs `getOrThrow()`. Per the docs, `clearCache` uses `isEnabled` directly to tell the unavailable cases apart.
- **`queue.ts`**: does not use `manageConnection`, because amqplib's own `recovery` retries the connection forever and re-runs `setup` after each reconnect. It does share `unavailabilityLatch`.
- **`dependency-health.ts`**: the health service reports dependency state using the `DependencyStatus` vocabulary. `state()` is the source of those values for managed connections.
- **`managed-connection.test.ts`**: the unit tests for this module.

## Notes
- `get()` and `getOrThrow()` return a memoised handle only if `isEnabled()` is true and `isReady(handle)` is true. Otherwise they go through `attempt()`, which de-duplicates concurrent callers onto one `connectPromise`.
- If `connect()` resolves `undefined`, the module treats it as "not configured". The connection is unavailable but nothing is logged, because nothing failed. `getOrThrow()` on a disabled dependency also rejects with this internal `NotConfigured` error.
- `onRecovered` fires only if a warning had been logged for the outage (`latch.clear()` returned true).
- `state()` reports `connecting` exactly while a connect attempt is in flight, rather than reading client socket flags.
- `isReady` may always return `true` for adapters that call `forget()` themselves when the handle closes.
- `close` receives `undefined` when no handle is live, so adapters that opened more than the handle can still close what lies beneath it.
