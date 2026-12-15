---
source: tests/replicas/shared-state.test.ts
source_sha256: 70139aac2f1dbcb5798b65d4e6222e35d838a822cc59a48b3d2f6b7f3b6d422b
context_sha256: a99ee273ddd2f02b14cf88b120b4006d670fe91a22792496f810a7d48c364465
generated_at: 2026-12-14T13:19:40.708747+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/shared-state.test.ts

## Purpose
A multi-copy integration suite that checks three pieces of state live in the shared stores (Redis and the backing stores), not in any one process: the rate-limit budget, the session, and the idempotency ledger. A single-process test can't tell a shared counter from a private one. Each case ends on a control that fails if the rig is broken, so one copy can't do all the work and still pass.

## Key elements
- `COPIES` (3): number of app copies behind the proxy. `jest.setTimeout` is set to `COPIES * BOOT_TIMEOUT_MS + 120_000`, because copies boot one after another and a Redis image pull needs margin.
- `NOTE`: a note body the contract accepts, used for the raced write.
- `keyPrefix()`: builds a rate-limit key prefix unique per run (pid + timestamp). A shared Redis remembers old counters, so a rerun within the window would start with a spent budget.
- `beforeAll`: throws if there is neither a container engine nor `NODE_TEST_REDIS_URL`. It never skips. Otherwise it starts Redis. `afterAll` stops it.
- Test 1, **rate-limit budget**: sets `NODE_RATE_LIMIT_*` env (Redis URL, prefix, max 5, 60s window). It sends 30 concurrent requests through the proxy and expects exactly 5 `200`s and 25 `429`s. The control is that the proxy's `servedBy()` spread has at least 2 entries.
- Test 2, **session**: signs up and logs in through the proxy. It then uses the bearer token directly on every copy (`200`). It refreshes on copy 1 and checks that copy 0 accepts the new token. It logs out on copy 2 and checks that the old bearer gets `401` on copy 0.
- Test 3, **idempotency**: signs up, then promotes the account to `support` by running a `grant-role.ts` script through `runSupportProcess`, because notes are staff-authored. It sends the same `Idempotency-Key` to copies 0 and 1 at once. Exactly one response is a non-replayed `201`. The other is either `replayed` or `409` (in flight). A listing from copy 2 must show exactly one note.

## Relationships
- `tests/replicas/support/redis.ts`: `startRedis` / `TestRedis` provide the Redis the copies share (its URL and stop method are used for env and teardown).
- `tests/replicas/support/copies.ts`: `withReplicas` boots the copies and proxy and exposes the proxy's port and `servedBy()`, plus `copies`, `direct(index)` and `environment`. `BOOT_TIMEOUT_MS` sizes the Jest timeout.
- `tests/replicas/support/client.ts`: `call` (HTTP helper returning `status`, `body`, `replayed`), `jsonHeaders` (auth headers) and `signUpAndLogIn` (returns `bearer` and `cookie`).
- `tests/replicas/support/run-process.ts`: `runSupportProcess` runs the role-granting script against the replicas' environment.
- `tests/support/container-engine.ts` (via the `@tests/container-engine` alias): `containerEngineAvailable()` decides whether Redis can be started in a container.

## Notes
- The suite deliberately fails rather than skips when no Redis can be provided.
- The session test hits copies through `replicas.direct(i)` to bypass the proxy's spread. The comment "the old token must die on copy 0" appears before the refresh step. The assertion that the old bearer is rejected comes after logout.
- Response bodies are cast with inline `as` narrowing, relying on the contracts (`{ token }`, `{ id }`, `{ items }`).
