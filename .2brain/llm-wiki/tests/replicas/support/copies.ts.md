---
source: tests/replicas/support/copies.ts
source_sha256: 84425ee7f6fd3651e2f3c38425995174f30bd74738eed769794d51062acf59bf
context_sha256: 3866f1b1bf31b8b0b47d975f8dd92605842af87cc6112f75a7f10abcdaf512c6
generated_at: 2026-12-29T05:28:14.257189+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/copies.ts

## Purpose
Test-support harness that boots N independent single-process copies of the app (each its own `node --import tsx src/main.ts`, one port each) over one ephemeral Mongo, with a round-robin proxy in front. It models orchestrator replicas: nothing forks from a primary, and each copy is signalled individually by pid (one SIGTERM, like a kubelet).

## Key elements
- `Copy` (interface): one running copy with `name` (`copy-N`), a stable `port`, `stop()` (SIGTERM, SIGKILL after 30 s), and `start()` (reboots on the same port and waits until it listens).
- `Replicas` (interface): the rig handed to a case. It has `copies`, the `proxy`, `direct(index)` (a copy's base URL, bypassing the proxy), `environment` (env for a plain process that must reach the same stores), and `stop()`.
- `withReplicas(options, use)`: the main export. It starts Mongo and then the proxy, creates the copies, and starts them sequentially. It waits until the proxy has seen every copy ready, then runs `use(replicas)`. It tears everything down however `use` ends, and also if setup fails.
- `BOOT_TIMEOUT_MS` (90 s): the deadline for one copy's whole boot (port open, then ready line).
- `copyEnvironment` (internal): builds a copy's env from `bootableEnvironment`, then `NODE_URL` set to the proxy's public address, `NODE_TRUST_PROXY_HOPS=1`, then the case's `env` overrides.
- `bootCopy` (internal): spawns the child and captures stdout/stderr (the last 40 chunks are kept). It waits for the port, then for the `Server listening on port` marker, within one shared deadline. On failure it stops the child and throws an error that includes the captured output.
- `startInOrder` and `proxyKnowsEveryCopy` (internal): sequential boot, and polling until `proxy.readyNames()` covers all copies.

## Relationships
- `./round-robin`: provides `startRoundRobinProxy` and the `RoundRobinProxy` type. The proxy is given a getter for the `copies` array and reads it on every poll.
- `@tests/spawned-app` (`tests/support/spawned-app.ts`): provides `bootableEnvironment`, `createMarkerCounter`, `freePort`, `stopChild` and `waitForListening`.
- `@tests/eventually` (`tests/support/eventually.ts`): `retryUntil` for the ready-line and proxy waits.
- `@tests/paths` (`tests/support/paths.ts`): `REPO_ROOT` is the spawn cwd and the base for the Mongo data dir.
- `@scenarios/support/ephemeral-mongo` and `ephemeral-mongod`: start the shared in-process Mongo.
- Consumers: `tests/replicas/rolling-restart.test.ts` and `tests/replicas/shared-state.test.ts` use this rig.
- `src/infrastructure/adapters/logger.ts` is listed as a graph neighbor. This file has no direct import of it. The only link visible here is that the ready line, `Server listening on port`, is logged by `src/app.ts`.

## Notes
- The proxy starts first, on an OS-chosen port, so copies can name it as their public address without a port being picked and left free for something else to take.
- Copies boot one at a time because the first tsx compile warms the cache.
- `stop()` after a copy has been stopped, or before it has started, is a no-op. Each `start()` pushes its booted process onto the rig's internal `running` list, which teardown stops.
- The Mongo data dir is `tmp/test/replicas-mongo/<uuid>` under the repo root, not `os.tmpdir()`, and it is removed on teardown.
- The `environment` field uses `copies[0].port`, a port the consuming process never listens on.
- Further background is in `docs/build/replicas-testing.md#the-multi-copy-suite`.
