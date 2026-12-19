---
source: k8s/drill.ts
source_sha256: 8e1deea52fb0b3174d414d6b9b8174f26ad0090c9302bf073bb243f6003daae2
context_sha256: c36f261f0b1a94944255ddf91fb259630491d2f92cdb7cf1f86dad8a43bae9f9
generated_at: 2026-12-19T04:23:00.076081+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/drill.ts

## Purpose
A command-line script (run via `k8s/rig.sh drill` against the kind cluster that `rig.sh up` created) that performs a rolling restart of the `app` deployment under steady traffic and checks the NetworkPolicy rules. It exits 1 when a check fails. It exists to prove graceful shutdown and network isolation actually work in the cluster. The related doc is `docs/operate/hosting.md`.

Checks it covers, per the header:
- No request fails during the restart.
- Every old pod exits 0 inside its grace period, with no forced-exit log line.
- Each old pod leaves the Service's ready endpoints well before it stops.
- A pod with no allow rule cannot connect to `app`, `mongo` or `cache`, while the `worker`, `worker-heavy` and `cron` labels still reach `mongo` and `cache` (rules in `k8s/base/networkpolicy.yaml`).

## Key elements
- **Config constants**: `KUBECONFIG`, `CONTEXT`, `NAMESPACE` (default `boilerplate`) and the edge URL `EDGE` (port from `RIG_PORT`, default 3072). All come from `RIG_*` env vars. `GRACE_MS` (30 s) mirrors `terminationGracePeriodSeconds` in `k8s/base/app.yaml`. Other tunables are `LOADERS` (4), `LOADER_PAUSE_MS`, `MIN_DRAIN_GAP_MS` (1 s), `ENDPOINT_SAMPLE_MS` (250 ms), `IDLE_GAP_REQUESTS` (10) and `IDLE_GAP_MS` (5200, just above the app's 5 s keep-alive).
- `say`: writes a line to stdout.
- `Check` and `PodRecord`: the verdict shape (`name`, `ok`, `detail`) and the per-pod observations (exit code, exit time, time dropped from endpoints, log text).
- `kubectl`: runs kubectl with the kubeconfig, context and namespace flags and resolves with stdout. It rejects with stderr on failure.
- `kubectlStream`: spawns a long-running kubectl and passes each complete stdout line to a callback. It returns the child process.
- `readyPods`: the names of Running and Ready `app` pods, oldest first.
- `readyEndpoints`: the pod names that are ready in the `app` Service's EndpointSlices.
- `failureLine` and `describeError`: format failure log lines. `describeError` unwraps the `cause` that fetch hides behind "fetch failed".
- `startTraffic(base)`: starts `LOADERS` loops that send `GET /` through the edge. It records statuses, errors and a line for each non-2xx or unanswered request. `stop()` ends the loops and waits for the last request.
- `watchOldPods`: for each old pod it follows the log (`logs -f --tail=0`), watches pod updates for the container exit code and timestamp, and polls endpoints to record when each pod first drops out after being seen ready.
- `checkOldPods`: turns those records into `Check`s:
  - every old pod exits 0;
  - no log contains `Graceful shutdown timeout`;
  - the drain gap, meaning exit time minus endpoint-drop time, is at least `MIN_DRAIN_GAP_MS`.

  The visible part of the file ends partway through this function.

## Relationships
- `k8s/probe.ts`: imports `probeFrom`, presumably for the NetworkPolicy connection checks. Its use is not visible in the shown part of the file.
- `tests/replicas/support/client.ts`: imports `call`, which `startTraffic` uses to send each request to the edge.
- `tests/support/eventually.ts`: imports `retryUntil` through the `@tests/eventually` alias. Its use is not visible in the shown part of the file.
- `src/infrastructure/adapters/logger.ts`: no interaction is visible in the shown part of the file.

## Notes
- Every kubectl call passes `--context`, so the drill cannot reach any other cluster. The kubeconfig and context are empty strings when the env vars are unset.
- The drain check uses `NaN` when a pod has no exit or drop time. The `!(gap >= MIN)` test makes missing data count as a failure.
- Endpoint sampling ignores sampling errors (`.catch(() => undefined)`), so a failed poll is skipped silently.
