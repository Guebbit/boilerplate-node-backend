---
source: tests/replicas/shared-state.test.ts
source_sha256: f6a59b14ac06845c3024d3b084988437a40325a715965af76b2825c07615f98a
context_sha256: db809349fb0a087dc387a90d88899a1ff2112e623073049e55b05c76fd67d9a6
generated_at: 2026-12-14T08:43:45.445522+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/shared-state.test.ts

## Purpose
A multi-copy integration test suite (Jest) verifying that two pieces of state live in the shared stores (Redis) rather than inside any single server copy: the rate-limit budget and the idempotency ledger. Neither can be detected in a one-process test, since one process can't tell a shared counter from a private one. Documented further in `docs/operate/hosting.md`.

## Key elements
- `COPIES` (3): number of server copies run behind the proxy. `jest.setTimeout` is set to `COPIES * BOOT_TIMEOUT_MS + 120_000` because copies boot sequentially and Redis may need to be pulled.
- `NOTE`: a valid note body used for the raced write.
- `keyPrefix()`: builds a per-run Redis key prefix from `process.pid` and `Date.now()`, so a later run doesn't inherit a budget already spent in a shared Redis.
- `beforeAll`: throws (never skips) if neither a container engine (`containerEngineAvailable()`) nor `NODE_TEST_REDIS_URL` is available; otherwise starts Redis via `startRedis()`. `afterAll` stops it.
- Test "spends one rate-limit budget across every copy": starts 3 replicas with Redis rate-limit env (`NODE_RATE_LIMIT_REDIS_URL`, `NODE_RATE_LIMIT_REDIS_PREFIX`, `NODE_RATE_LIMIT_MAX=5`, `NODE_RATE_LIMIT_WINDOW_MS=60000`), fires 30 concurrent `GET /` requests through the proxy, and expects exactly 5 `200`s and 25 `429`s. Control: `replicas.proxy.servedBy().size >= 2`.
- Test "runs one write once when the same Idempotency-Key reaches two copies at once": with `NODE_ADMIN_KEY` set, sends the same `POST /notes` with one `idempotency-key` directly to copies 0 and 1 concurrently. Expects exactly one executed response (201, not replayed), the other either replayed or a `409`. Then lists notes via copy 2 and expects exactly one item.

## Relationships
- `tests/support/container-engine.ts`: supplies `containerEngineAvailable()` for the Redis availability check.
- `tests/replicas/support/redis.ts`: supplies `startRedis()` and the `TestRedis` type (`url`, `stop()`).
- `tests/replicas/support/client.ts`: supplies `ADMIN_KEY`, `call` (HTTP helper returning `status`, `body`, `replayed`), and `jsonHeaders` (auth/JSON headers).
- `tests/replicas/support/copies.ts`: supplies `BOOT_TIMEOUT_MS` and `withReplicas`, which boots the copies and exposes `proxy` (`port`, `servedBy()`) and `direct(index)` URLs.

## Notes
- Every case ends with a control that fails if the rig is broken (proxy spread across at least two copies, or an assertion about a second copy by name), so "shared" can't result from one copy doing all the work.
- The idempotency test deliberately uses the admin key as bearer; the module comment notes the admin key carries no session.
- The suite refuses to skip when no Redis is obtainable, by design.
