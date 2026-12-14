---
source: k8s/drill.ts
source_sha256: f9cd22b53bec1d05f92472bb8a26f88d7a4ee68bcdcb8fa876ff168d0a5f3ea9
context_sha256: c36f261f0b1a94944255ddf91fb259630491d2f92cdb7cf1f86dad8a43bae9f9
generated_at: 2026-12-14T06:59:54.477845+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/drill.ts

## Purpose
A command-line script that `k8s/rig.sh drill` runs against the kind cluster that `rig.sh up` created. It does a rolling restart of the `app` deployment while steady traffic hits the edge, then checks NetworkPolicy behavior. It exits 1 if any check fails. The module doc points to `docs/operate/hosting.md`.

## Key elements
- **Config constants**: `KUBECONFIG`, `CONTEXT`, `NAMESPACE` and the edge URL `EDGE` all come from `RIG_*` env vars. `GRACE_MS` (30 s) mirrors `terminationGracePeriodSeconds` in `k8s/base/app.yaml`. `LOADERS`, `LOADER_PAUSE_MS`, `MIN_DRAIN_GAP_MS` (1000) and `ENDPOINT_SAMPLE_MS` (250) tune the traffic and the checks.
- **`say`**: writes a line to stdout, which is the tool's output.
- **`Check`**: a verdict with `name`, `ok` and `detail`.
- **`PodRecord`**: per-pod `exitCode`, `exitAt`, `droppedAt` (when the pod left the ready endpoints) and its accumulated `log`.
- **`kubectl(args)`**: runs `kubectl` through `execFile`. It always passes `--kubeconfig`, `--context` and `-n`, so it can only reach the rig. It resolves with stdout and rejects with stderr.
- **`kubectlStream(args, onLine)`**: spawns a long-running `kubectl` and calls `onLine` for each complete stdout line. It returns the child process.
- **`readyPods()`**: the Ready `app` pods, oldest first.
- **`readyEndpoints()`**: the pod names that are ready in the `app` Service's EndpointSlices.
- **`startTraffic(base)`**: runs 4 loaders that `GET /` through the edge using `call`. It collects statuses and errors, and `stop()` waits for the last request to finish.
- **`watchOldPods(oldPods, records)`**: for each old pod, streams its logs and tails a pod watch for exit codes. It also samples endpoints every 250 ms to record when each pod drops out of the ready set. It returns the child processes and a `stopSampling` function.
- **`checkOldPods(records)`**: returns three checks:
  - Every old pod exits 0.
  - No log contains "Graceful shutdown timeout".
  - Each pod leaves the ready endpoints at least 1000 ms before it exits.
- **`checkNetworkPolicy()`**: reads the `app` deployment's image, then probes nine role/target cases with `probeFrom`. A `netpol-stranger` pod is expected to `TIMEOUT` against `app:3000`, `mongo:27017` and `cache:6379`. The `worker`, `worker-heavy` and `cron` roles are expected to be `OPEN` to mongo and cache.

The rest of the file is not shown here. It presumably contains the code that performs the restart and reports results.

## Relationships
- **`k8s/probe.ts`**: supplies `probeFrom`. `checkNetworkPolicy` calls it with the local `kubectl` function and a `{name, role, image, target}` spec for each case.
- **`tests/replicas/support/client.ts`**: supplies `call`, which the traffic loaders use to send requests to the edge.
- **`tests/support/eventually.ts`**: supplies `retryUntil`, imported via the `@tests/eventually` alias.
- **`src/infrastructure/adapters/logger.ts`**: no interaction is visible in the part of the file shown.

## Notes
- `checkNetworkPolicy` is meant to run after the restart. A pod labelled `app` would join the Service's endpoints and skew the endpoint checks. The `worker`, `worker-heavy` and `cron` labels join no Service the drill uses.
- A pod's drain gap is `exitAt - droppedAt`. If either value is missing it becomes `NaN`, and `!(gap >= MIN)` then counts the pod as failing.
- `droppedAt` is only set for pods that the sampler saw ready first.
- Errors in endpoint sampling are swallowed, so a failed sample just skips that tick.
- The pod watch's jsonpath output is tab-separated, but kubectl pads columns with spaces, so lines are split on whitespace.
- The `RIG_*` variables have no defaults except `RIG_NAMESPACE` (`boilerplate`) and `RIG_PORT` (`3072`). `KUBECONFIG` and `CONTEXT` default to an empty string.
