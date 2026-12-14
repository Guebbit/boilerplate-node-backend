---
source: tests/replicas/rolling-restart.test.ts
source_sha256: bb372b0e81feea5f8e0b07d96b39654db894421b19b0922acfd060d20ded9062
context_sha256: 7a7932b04ec7543a3c9460c21d30711bdf876f7fc7e06c9f695bc6f79a227801
generated_at: 2026-12-14T08:43:31.568314+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/rolling-restart.test.ts

## Purpose
An integration test for the multi-copy suite. It restarts every copy behind a load-balancing proxy, one after another, while steady traffic keeps flowing. It checks that the lame-duck delay (`NODE_SHUTDOWN_DELAY_MS`) lets the proxy notice, by polling `/readyz`, that a copy is leaving. The proxy must then count no 502 or 503, and every request must be answered 200.

## Key elements
- `COPIES` (3), `DELAY_MS` (1000), `LOADERS` (4), `LOADER_PAUSE_MS` (20): test parameters. `DELAY_MS` must cover at least four of the proxy's 250 ms readiness polls.
- `jest.setTimeout(...)`: derived from `COPIES * BOOT_TIMEOUT_MS * 2 + 180_000`, to cover two boots and one stop per copy.
- `Traffic` / `startTraffic(base)`: runs several loaders that send `GET /` through the proxy until stopped. It records answered statuses and unanswered requests (`errors`). `stop()` resolves once the last request finishes.
- `startSlowPost(port, bearer)`: opens a raw `http.request` POST to `/notes` on one copy. It sends half the body and holds the other half until `finish()` is called. `status` resolves with the response code.
- `restart(replicas, copy, bearer)`: opens a slow POST, waits 100 ms, then calls `copy.stop()`. After `DELAY_MS + 500` ms it finishes the POST and awaits both the stop and the response status. It then restarts the copy and polls with `retryUntil` until the proxy's `servedBy()` count for that copy rises. It returns the slow POST's status.
- The single `it` case runs inside `withReplicas`. It sets `NODE_ADMIN_KEY`, `NODE_SHUTDOWN_DELAY_MS` and `NODE_RATE_LIMIT_MAX=1000000`. It restarts the copies sequentially while traffic runs.
- Assertions:
  - `proxy.failures()` is `{ badGateway: 0, unavailable: 0 }`.
  - There are no traffic errors and no non-200 statuses.
  - Every slow POST returned 201.
  - More than 100 requests were served.
  - `servedBy().size` equals `COPIES`.

## Relationships
- `./support/copies`: provides `withReplicas`, `BOOT_TIMEOUT_MS` and the `Copy` and `Replicas` types. These supply the rig, the proxy (`port`, `servedBy()`, `failures()`) and each copy's `start`, `stop`, `name` and `port`.
- `./support/client`: provides `call` (used by the traffic loaders), `jsonHeaders` and `ADMIN_KEY`.
- `@tests/eventually` (`tests/support/eventually.ts`): provides `retryUntil`, used to wait until a restarted copy receives traffic again.
- `src/infrastructure/adapters/logger.ts` is listed as a neighbor, but this file has no visible interaction with it.

## Notes
- Traffic is stopped in a `finally` block so loaders don't keep the jest process open against a dead proxy if a restart fails.
- The rate limit is raised because the steady load would otherwise exhaust the default per-address budget and return 429.
- Each restart waits until the proxy serves the restarted copy again before the next copy is stopped, so two copies are never out at once.
- The slow POST finishes after the lame-duck delay, so the request completes while the listener is closed and the copy is draining.
