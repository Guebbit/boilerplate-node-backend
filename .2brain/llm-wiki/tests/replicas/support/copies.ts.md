---
source: tests/replicas/support/copies.ts
source_sha256: 84425ee7f6fd3651e2f3c38425995174f30bd74738eed769794d51062acf59bf
context_sha256: 3b80a63ee60d8691d857907704ee8b4477ce15b37581fc50c7761a405d53422e
generated_at: 2026-12-14T08:44:11.068514+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/copies.ts

## Purpose
Test support that boots N independent single-process copies of the app (each its own `node --import tsx src/main.ts`, one port each) over one ephemeral Mongo, behind a round-robin proxy. It mimics orchestrator replicas: nothing forks from a primary, and each copy is signalled by its own pid with a single SIGTERM, as a kubelet would.

## Key elements
- `Copy` (interface): one running copy with `name` (`copy-N`), a stable `port`, `stop()` (SIGTERM, then SIGKILL after 30 s) and `start()` (reboots on the same port and waits until it listens).
- `Replicas` (interface): the rig handed to a case. It has `copies`, `proxy`, `direct(index)` (a copy's base URL, bypassing the proxy), `environment` (env for a plain process that needs the same stores, such as a cron job) and `stop()`.
- `BOOT_TIMEOUT_MS` (90 000): the budget for a copy's whole boot, i.e. port open and then the ready line.
- `withReplicas({ count, env? }, use)`: the main export. It creates an ephemeral Mongo and starts the proxy. It then creates the copies, boots them in order and waits until the proxy has seen all of them ready. It runs `use(replicas)` and always stops everything afterwards, even if boot or `use` fails.
- `copyEnvironment` (internal): layers `bootableEnvironment` defaults, then `NODE_URL` (the proxy's public address) and `NODE_TRUST_PROXY_HOPS=1`, then the case's `env` overrides.
- `bootCopy` (internal): spawns the process. It captures the last 40 output chunks and waits for the port and then the `Server listening on port` marker, under one shared deadline. On failure it stops the child and throws an error that includes the captured output.
- `startInOrder` and `proxyKnowsEveryCopy` (internal): sequential startup, and a poll of `proxy.readyNames()` until it equals the copy count.

## Relationships
- `scenarios/support/ephemeral-mongo.ts` and `ephemeral-mongod.ts`: `startEphemeralMongo({ dbPath, startInProcess: startInProcessMongod })` provides the shared database.
- `tests/replicas/support/round-robin.ts`: `startRoundRobinProxy(() => copies)` and the `RoundRobinProxy` type (`port`, `stop`, `readyNames`).
- `tests/support/spawned-app.ts`: `bootableEnvironment`, `createMarkerCounter`, `freePort`, `stopChild` and `waitForListening`.
- `tests/support/eventually.ts`: `retryUntil` polls for readiness.
- `tests/support/paths.ts`: `REPO_ROOT` is used as the spawn cwd and for the Mongo data path.
- `tests/replicas/rolling-restart.test.ts` and `shared-state.test.ts`: the consumers, which call `withReplicas`.
- `src/infrastructure/adapters/logger.ts`: no import appears here, so there is no direct interaction visible in this file.

## Notes
- The proxy starts before the copies, on an OS-chosen port, so its address can be given to them as `NODE_URL`. Every copy therefore reports the same public issuer, as behind a real balancer.
- Copies boot sequentially because the first tsx compile warms the cache.
- The Mongo data directory is `tmp/test/replicas-mongo/<uuid>` under the repo root, not the shared `os.tmpdir()`. It is removed on stop.
- `environment` uses `copies[0].port`, a port the plain process never listens on.
- The copies list is mutable and read by the proxy on every poll, so it may be empty while the proxy starts.
- Every `start()` pushes its process onto an internal `running` list, so `stopAll` signals every process that was ever started. After a restart, the earlier process is still in that list.
