---
source: tests/replicas/rolling-restart.test.ts
source_sha256: 884a65d520909ddf626054c37d936a339838f071d0db5f50ca2a14b429afc60d
context_sha256: 28d3c575b47970cfc7c2a4bc8a759ba367508c9c6dddeeb3476e94b098671199
generated_at: 2026-12-14T13:19:23.605939+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/rolling-restart.test.ts

## Purpose
An end-to-end test of a rolling restart behind a load balancer. Three copies of the app sit behind a proxy and are stopped and restarted one at a time while steady traffic runs. The balancer only learns a copy is leaving by polling `/readyz`, so a copy that closed its listener at the stop signal would drop requests sent to it before the next poll. The test checks that the lame-duck delay (`NODE_SHUTDOWN_DELAY_MS`) prevents this. The proxy must count no 502 and no 503, and every request must be answered 200.

## Key elements
- `COPIES` (3), `DELAY_MS` (1000), `LOADERS` (4) and `LOADER_PAUSE_MS` (20) set the rig size and load shape. `DELAY_MS` must cover at least four of the proxy's 250 ms readiness polls. The Jest timeout is derived from `COPIES * BOOT_TIMEOUT_MS * 2 + 180_000`.
- `Traffic` / `startTraffic(base)` runs several loaders that each loop `GET /` through the proxy until stopped. It records the status of every answered request in `statuses` and every unanswered one (reset or refused) in `errors`. `stop()` resolves once the last request finishes.
- `startSlowPost(port, bearer)` opens a `POST /notes` straight to one copy and writes only half the body. It returns `status` (a promise of the response status) and `finish()` (sends the second half).
- `restart(replicas, copy, bearer)`:
  1. Starts a slow POST and waits 100 ms.
  2. Calls `copy.stop()`.
  3. Waits `DELAY_MS + 500` ms, then finishes the POST, so the request ends after the listener has closed and while the copy drains.
  4. Restarts the copy.
  5. Polls `replicas.proxy.servedBy()` until the proxy sends that copy traffic again.
  6. Resolves with the slow POST's status.
- The single test, `a rolling restart`, uses `withReplicas` with `NODE_SHUTDOWN_DELAY_MS` set to `DELAY_MS` and `NODE_RATE_LIMIT_MAX` set to `'1000000'`. It signs up and logs in, promotes the account to `support` through `runSupportProcess`, and starts traffic. It then restarts each copy in sequence.

## Relationships
- `tests/replicas/support/copies.ts` provides `withReplicas`, `BOOT_TIMEOUT_MS` and the `Copy` / `Replicas` types. The test uses them for the rig (copies, proxy, environment), copy `stop()`/`start()`, and the proxy's `failures()` and `servedBy()`.
- `tests/replicas/support/client.ts` provides `call`, `jsonHeaders` and `signUpAndLogIn`, which the test uses for HTTP requests, auth headers and account setup.
- `tests/replicas/support/run-process.ts` provides `runSupportProcess`, which the test uses to run a support script that gives the account the `support` role.
- `tests/support/eventually.ts` provides `retryUntil`, which the test uses to wait until a restarted copy receives proxy traffic.
- `src/infrastructure/adapters/logger.ts` is listed as a graph neighbor. The file shows no direct use of it.

## Notes
- Only one copy is out at a time. `restart` doesn't return until the proxy is serving the restarted copy again.
- Traffic is stopped in a `.finally`, so a failed restart doesn't leave loaders running against a dead proxy and hang the Jest process.
- The rate limit is raised because the steady load would otherwise exhaust the default per-address budget and return 429.
- The account is promoted because notes are staff-authored and sign-up creates a customer.
- Assertions:
  - The proxy's `failures()` equals `{ badGateway: 0, unavailable: 0 }`.
  - There are no connection errors and no non-200 statuses.
  - Each slow POST returns 201.
- Control assertions:
  - More than 100 requests were answered.
  - `servedBy()` has an entry for every copy.
- Related docs: `docs/operate/health-checks.md#shutting-down-behind-a-load-balancer`.
