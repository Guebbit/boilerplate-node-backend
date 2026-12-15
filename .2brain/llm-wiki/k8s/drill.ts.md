---
source: k8s/drill.ts
source_sha256: 0e2c97fbbdd905cc7130ca929bf2e22b8d3e537d548eb801c0270d4f7b09390d
context_sha256: 3fb986af2f7aa233155bf20bafb132804fb5ca7b57dd66deefdb79baf9d983c1
generated_at: 2026-12-14T09:47:46.773516+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/drill.ts

## Purpose
A command-line drill, run by `k8s/rig.sh drill` against the kind cluster that `rig.sh up` created. It performs a rolling restart of `app` under steady traffic, then checks that the shutdown and drain behaviour holds. It prints each verdict and exits 1 when a check fails.

Its checks:
- No request fails during the restart.
- Every old pod exits 0 inside its grace period and logs no forced-exit line.
- Each old pod leaves the Service's ready endpoints well before it stops.
- A stream held on an old pod receives the drain `retry:`. This uses observability's stream, opened by an account the drill grants the operator role in Mongo.
- A pod with no allow rule cannot open a connection to app, mongo or cache. The worker, worker-heavy and cron labels still reach mongo and cache (NetworkPolicy, `k8s/base/networkpolicy.yaml`).

## Key elements
- **Config constants**: `KUBECONFIG`, `CONTEXT`, `NAMESPACE` and the edge port come from `RIG_*` env vars. `GRACE_MS` (30 s) mirrors `terminationGracePeriodSeconds` in `k8s/base/app.yaml`. Other tuning constants are `LOADERS`, `LOADER_PAUSE_MS`, `MIN_DRAIN_GAP_MS` and `ENDPOINT_SAMPLE_MS`.
- `say`: writes a line to stdout.
- `Check` / `PodRecord` / `Traffic`: types for a verdict, what a pod's watch has recorded (exit code, exit time, endpoint-drop time, log), and the traffic result with its `stop()` handle.
- `kubectl`: runs kubectl via `execFile` with the rig's kubeconfig, context and namespace, and resolves with stdout.
- `kubectlStream`: spawns a long-running kubectl and passes each complete stdout line to a callback.
- `readyPods`: lists Ready `app` pods, oldest first.
- `readyEndpoints`: reads the `app` Service's ready pods from its EndpointSlices.
- `portForward`: forwards a random local port to a specific pod and port, so requests reach that pod only. It resolves once kubectl reports it is listening.
- `startTraffic`: runs `LOADERS` concurrent loops of `GET /` through the edge, recording statuses and errors.
- `watchOldPods`: follows each old pod's logs, watches pod updates for container exit codes, and samples endpoints to find when each pod left the ready set.
- `checkOldPods`: turns those records into three checks: exit 0, no `Graceful shutdown timeout` log, and an endpoint-drop gap of at least `MIN_DRAIN_GAP_MS` before exit.

## Relationships
- `k8s/probe.ts`: imports `probeFrom`. This is used for the NetworkPolicy connectivity checks, which the visible part of the file does not show in use.
- `tests/replicas/support/client.ts`: provides `call`, `jsonHeaders` and `signUpAndLogIn`. `call` drives the traffic loaders.
- `tests/replicas/support/event-stream.ts`: provides `openEventStream`, for the stream held on an old pod.
- `tests/replicas/support/run-process.ts`: provides `runSupportProcess`.
- `tests/support/eventually.ts`: provides `retryUntil`, imported via the `@tests/eventually` alias.
- `tests/support/spawned-app.ts`: provides `bootableEnvironment`, imported via the `@tests/spawned-app` alias.
- `src/infrastructure/adapters/logger.ts`: a graph neighbor, but nothing in the visible part of the file shows how it is used.

## Notes
- Every kubectl call passes `--kubeconfig` and `--context` explicitly. The drill therefore cannot touch another cluster, and the `RIG_*` env vars must be set (the kubeconfig and context default to empty strings).
- Direct pod access goes through `kubectl port-forward` rather than the edge. This lets a request or stream target one specific pod.
- `checkOldPods` fails any pod with a missing exit time or drop time. The comparison `!(gap >= MIN_DRAIN_GAP_MS)` treats `NaN` as a failure.
- Endpoint sampling swallows kubectl errors and keeps polling.
- Further background is in `docs/operate/hosting.md`.
