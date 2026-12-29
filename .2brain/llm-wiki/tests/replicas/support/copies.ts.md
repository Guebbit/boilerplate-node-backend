---
source: tests/replicas/support/copies.ts
source_sha256: 84425ee7f6fd3651e2f3c38425995174f30bd74738eed769794d51062acf59bf
context_sha256: 3866f1b1bf31b8b0b47d975f8dd92605842af87cc6112f75a7f10abcdaf512c6
generated_at: 2026-12-29T06:41:55.577842+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/copies.ts

## Purpose
Test helper that boots N independent single-process copies of the app (each its own `node --import tsx src/main.ts`, one port each) over one shared ephemeral Mongo, with a round-robin proxy in front. It models orchestrator replicas: nothing forks from a primary, and each copy is signalled by its own pid with a single SIGTERM, like a kubelet.

## Key elements
- `withReplicas(options, use)` — main entry. Takes `{ count, env? }` and a callback `use(replicas)`. Boots everything, runs the case, and always stops everything afterward (also when boot fails or `use` throws).
- `Copy` — one running copy: `name` (`copy-0`, …), `port` (stable across restarts), `stop()` (SIGTERM, SIGKILL after 30 s) and `start()` (reboot on the same port).
- `Replicas` — the rig handed to the case:
  - `copies`: every copy, in start order.
  - `proxy`: the round-robin proxy clients talk to.
  - `direct(index)`: a copy's own base URL, bypassing the proxy.
  - `environment`: the env a copy runs with, for a separate plain process (such as a cron job) that must reach the same stores. It names the port of `copies[0]`, which that process never listens on.
  - `stop()`: stops the proxy, every copy and the database.
- `BOOT_TIMEOUT_MS` (90 s) — budget for one copy's boot: port open, then the ready line.
- `copyEnvironment` (internal) — layers `bootableEnvironment` defaults, then `NODE_URL` set to the proxy's public address and `NODE_TRUST_PROXY_HOPS=1`, then the case's `env` overrides.
- `bootCopy` (internal) — spawns a copy, captures the last 40 output chunks, and waits for the port to listen and for the `Server listening on port` marker. On failure it stops the child and throws an error that includes the captured output.
- `startInOrder` / `proxyKnowsEveryCopy` (internal) — start copies sequentially, then wait until the proxy's `readyNames()` count equals the copy count.

## Relationships
- `./round-robin` — supplies `startRoundRobinProxy` and the `RoundRobinProxy` type. The proxy reads the live `copies` array on each poll.
- `tests/support/spawned-app.ts` — supplies `bootableEnvironment`, `createMarkerCounter`, `freePort`, `stopChild` and `waitForListening`.
- `tests/support/eventually.ts` — supplies `retryUntil`, used for the ready-line wait and the proxy-readiness wait.
- `tests/support/paths.ts` — supplies `REPO_ROOT`, used as the child's cwd and for the Mongo `dbPath`.
- `@scenarios/support/ephemeral-mongo` and `ephemeral-mongod` — start the shared Mongo through `startEphemeralMongo` with `startInProcessMongod`.
- `tests/replicas/rolling-restart.test.ts` and `tests/replicas/shared-state.test.ts` — the suites that use this rig.
- `src/infrastructure/adapters/logger.ts` — no direct import. The only link visible in this file is the ready marker `Server listening on port`, which the file says `src/app.ts` logs.

## Notes
- The proxy starts first, on an OS-chosen port, so the copies can name it as their public address (`NODE_URL`) without a port being picked and left free to be taken.
- Copies start sequentially because the first boot warms the tsx compile cache.
- Mongo's `dbPath` is a fresh UUID directory under `tmp/test/replicas-mongo/`, not `os.tmpdir()`. It is removed on stop.
- The ready line is detected with a split-safe marker counter, since it can arrive across two `data` events.
- `bootCopy` gives both waits one shared deadline: the second wait gets whatever time the first left.
- Each copy spawns with `node --import tsx`, not `npx tsx`, so the signalled pid is the app's own.
- `stopChild` waits past the app's own 15 s shutdown deadline.
