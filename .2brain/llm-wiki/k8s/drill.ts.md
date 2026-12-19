---
source: k8s/drill.ts
source_sha256: ac1e2398fb4747e23b6c389c13ab69aed5f8b1439a9fc591a3d4ef388b8680af
context_sha256: 3fb986af2f7aa233155bf20bafb132804fb5ca7b57dd66deefdb79baf9d983c1
generated_at: 2026-12-19T06:00:00.885488+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/drill.ts

## Purpose
An executable `tsx` script (run by `k8s/rig.sh drill` against the kind cluster that `rig.sh up` created) that checks graceful shutdown and network isolation. It performs a rolling restart of `app` under steady traffic, then verifies a drain `retry:` on observability's stream. It exits 1 when any check fails.

## Key elements
- **Config constants**: `KUBECONFIG`, `CONTEXT` and `NAMESPACE` (default `boilerplate`) come from `RIG_*` env vars. `EDGE` is `http://127.0.0.1:${RIG_PORT ?? 3072}`. Tuning values are `GRACE_MS` (30 s, matching `terminationGracePeriodSeconds` of `app`), `LOADERS` (4), `LOADER_PAUSE_MS`, `MIN_DRAIN_GAP_MS` (1 s) and `ENDPOINT_SAMPLE_MS` (250 ms). The idle-gap phase uses `IDLE_GAP_REQUESTS` (10) and `IDLE_GAP_MS` (5200, just above the app's 5 s keep-alive).
- `say`: writes a line to stdout.
- `Check` and `PodRecord`: `Check` is a verdict (`name`, `ok`, `detail`). `PodRecord` holds a pod's `exitCode`, `exitAt`, `droppedAt` (when it left the ready endpoints) and its accumulated `log`.
- `kubectl(args)`: runs kubectl via `execFile` and resolves with stdout. Every call passes `--kubeconfig`, `--context` and `-n`, so the drill cannot reach another cluster.
- `kubectlStream(args, onLine)`: spawns a long-running kubectl and feeds complete stdout lines to a callback.
- `readyPods()`: names of Ready app pods, oldest first.
- `readyEndpoints()`: pod names that are ready in the `app` Service's EndpointSlices.
- `portForward(pod, remotePort)`: forwards a random local port to one specific pod and returns `{ base, child }`. It parses kubectl's "Forwarding from" line to find the port.
- `failureLine` and `describeError`: format failure log lines. `describeError` unwraps `cause`, because fetch reports network failures only as "fetch failed".
- `Traffic` and `startTraffic(base)`: `LOADERS` concurrent loops send `GET /` through the edge. They record statuses, errors and one line per non-2xx or unanswered request, and expose `stop()`.
- `watchOldPods(oldPods, records)`: follows each old pod's logs, watches pod updates for container exit codes, and samples endpoints to stamp `droppedAt`. It returns the child processes and a `stopSampling` function.

The visible portion ends partway through `watchOldPods`, so the rest of the drill flow is not described here.

## Relationships
- `k8s/probe.ts`: imports `probeFrom`.
- `tests/replicas/support/client.ts`: provides `call`, `jsonHeaders` and `signUpAndLogIn`. `call` is used by the traffic loaders.
- `tests/replicas/support/event-stream.ts`: provides `openEventStream`, the stream reader used for the drain `retry:` check.
- `tests/replicas/support/run-process.ts`: provides `runSupportProcess`.
- `tests/support/eventually.ts`: provides `retryUntil`, imported via the `@tests/eventually` alias.
- `tests/support/spawned-app.ts`: provides `bootableEnvironment`, imported via the `@tests/spawned-app` alias.
- `src/infrastructure/adapters/logger.ts`: no use is visible in the shown portion.

## Notes
- The header states the checks: no failed requests during the restart, old pods exit 0 within the grace period with no forced-exit log line, each old pod leaves the ready endpoints well before it stops, the drain `retry:` reaches a held stream, and NetworkPolicy blocks unallowed pods. The NetworkPolicy check also expects the worker, worker-heavy and cron labels to still reach mongo and cache.
- `GRACE_MS` duplicates the value in `k8s/base/app.yaml`, so the two must be kept in sync by hand.
- The script targets the cluster through its `RIG_*` env vars, which `rig.sh` supplies.
