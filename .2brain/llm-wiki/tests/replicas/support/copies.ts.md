---
source: tests/replicas/support/copies.ts
source_sha256: 84425ee7f6fd3651e2f3c38425995174f30bd74738eed769794d51062acf59bf
context_sha256: 3b80a63ee60d8691d857907704ee8b4477ce15b37581fc50c7761a405d53422e
generated_at: 2026-12-14T13:20:18.994805+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/copies.ts

## Purpose
Test-support helper that boots N independent copies of the app, each its own `node --import tsx src/main.ts` process on its own port. All copies share one ephemeral Mongo (plus whatever Redis the case supplies through `env`), and a round-robin proxy sits in front of them. It models orchestrator replicas, so nothing forks from a primary. Each copy is signalled by its own pid, with one SIGTERM per copy, as a kubelet would send it.

## Key elements
- `withReplicas(options, use)` is the main entry point. `options` is `{ count, env? }`. It creates a Mongo db directory under `tmp/test/replicas-mongo/<uuid>` and starts an ephemeral Mongo. It then starts the proxy, builds the copies, boots them one at a time, and waits until the proxy has seen every copy ready. It calls `use(replicas)` and always tears everything down, including when `use` or the boot fails.
- `Replicas` is the rig handed to the case:
  - `copies`: every copy, in start order.
  - `proxy`: the round-robin proxy.
  - `direct(index)`: the base URL of one copy, bypassing the proxy.
  - `environment`: the env a copy runs with, for an outside process that must reach the same stores. It names a port that process never listens on.
  - `stop()`: stops the proxy, every copy, then Mongo, and removes the db directory.
- `Copy` is one running copy:
  - `name`: `copy-<i>`.
  - `port`: stable across a restart.
  - `stop()`: SIGTERM, then SIGKILL after 30 s.
  - `start()`: boots the copy again on the same port.
- `BOOT_TIMEOUT_MS` is 90 000 ms. It is the budget for a copy's whole boot and for the proxy to see all copies.
- `copyEnvironment` (internal) layers the `bootableEnvironment` defaults, then `NODE_URL` set to the proxy's public URL, then `NODE_TRUST_PROXY_HOPS=1`, then the case's `env` overrides.
- `bootCopy` (internal) spawns the process. It waits for the port to listen, then for the ready marker `Server listening on port`, within one shared deadline. If boot fails, it stops the child and throws an error that includes the last captured output. At most 40 output chunks are kept.
- `startInOrder` and `proxyKnowsEveryCopy` (internal) boot the copies sequentially and wait for the proxy to report all copies ready.

## Relationships
- `scenarios/support/ephemeral-mongo.ts` provides `startEphemeralMongo`. `scenarios/support/ephemeral-mongod.ts` provides `startInProcessMongod`, passed as `startInProcess`.
- `./round-robin` provides `startRoundRobinProxy` and the `RoundRobinProxy` type. The proxy is given the live `copies` array and polls it, and `readyNames()` is used to confirm readiness.
- `tests/support/spawned-app.ts` provides `bootableEnvironment`, `createMarkerCounter`, `freePort`, `stopChild` and `waitForListening`.
- `tests/support/eventually.ts` provides `retryUntil`. `tests/support/paths.ts` provides `REPO_ROOT`.
- `tests/replicas/rolling-restart.test.ts` and `tests/replicas/shared-state.test.ts` are the consumers of this file.
- `src/infrastructure/adapters/logger.ts` is a graph neighbor, but this file has no direct interaction with it.

## Notes
- The proxy starts before the copies on an OS-chosen port, because the copies need its address as their public `NODE_URL`. This avoids picking a port and leaving it free for something else to take. Tokens name that URL as issuer.
- Copies boot sequentially because the first boot warms the tsx compile cache.
- `makeCopy` allocates each copy's port once with `freePort`. A restart reuses the same port.
- The copies array starts empty and is filled before any boot. The proxy reads it on each poll, so it only sees copies once they are filled in.
- The app is spawned with `node --import tsx`, not `npx tsx`, so the pid being signalled is the app's own.
- A copy's `stop()` does nothing if it was never started. Each `start()` call adds its process to an internal list, and `Replicas.stop()` stops all of them.
- If `use` throws or rejects, `Replicas.stop()` still runs through `.finally`. If boot fails, `stopAll` runs and the error is rethrown.
