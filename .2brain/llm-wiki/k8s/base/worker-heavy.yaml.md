---
source: k8s/base/worker-heavy.yaml
source_sha256: cfd251320cae4aeda0fcaaa51be48341ad1c4eeb7f69610163f137532e85cfd4
context_sha256: 9a7dabda63cad63611273480d8b0812f2e02cc68b4a7d8d7d7a36ffcb3c156ff
generated_at: 2026-12-14T09:46:52.606235+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/worker-heavy.yaml

## Purpose
Kustomize base manifest for `worker-heavy`, the CPU- and memory-bound queue consumer (image digests, whole-account exports). It runs the same image and entry point as `worker`, but with `NODE_WORKER_ROLE=heavy` it consumes only the heavy channels, so bursts of uploads never starve light jobs such as reset mail. It processes one job at a time under a memory cap. The file holds a Deployment and a metrics Service.

## Key elements
- **Deployment `worker-heavy`**
  - 1 replica. Scale manually with `kubectl scale`.
  - `RollingUpdate` with `maxSurge: 1` and `maxUnavailable: 0`.
  - `terminationGracePeriodSeconds: 30`.
  - Pod security: non-root uid/gid 1000, `seccompProfile: RuntimeDefault`, no service-account token. The container has a read-only root filesystem, no privilege escalation, and all capabilities dropped.
- **Container**
  - Image `boilerplate-app`.
  - `args: [node, --import, tsx, src/worker.ts]`.
  - `envFrom` the `app-env` and `edge-env` ConfigMaps.
  - Env: `NODE_SERVICE_NAME=api-worker-heavy`, `NODE_WORKER_ROLE=heavy`, `NODE_OPTIONS=--max-old-space-size=640`.
- **Resources**
  - Requests: 50m CPU, 640Mi memory.
  - Limit: 1Gi memory, no CPU limit.
- **Probes**
  - Port `metrics` (3010).
  - Startup and liveness both hit `GET /livez`.
  - Startup allows 36 failures at a 5 s period.
  - Liveness runs every 30 s with 3 failures allowed.
- **Volumes**
  - `tmp`: emptyDir, 64Mi.
  - `secrets`: Secret `app-secrets`, mode 0444, mounted read-only at `/run/secrets`.
  - `data`: PVC `data`, mounted at `/app/tmp/storage` (subPath `storage`) and `/app/tmp/quarantine` (subPath `quarantine`).
- **Service `worker-heavy`**: ClusterIP, port 3010 to the named port `metrics`, for Prometheus scraping.

## Relationships
- **`k8s/base/app.yaml`**
  - The worker reuses the app's module graph, and the memory sizing refers to the app's ~560 MB steady state.
  - It mounts the same `data` PVC and paths as `app`, and the same `app-env` ConfigMap and `app-secrets` Secret.
- **`k8s/base/kustomization.yaml`**: Presumably lists this file as a resource, since it is a base manifest. The file itself does not show this.

## Notes
- Without `NODE_RABBITMQ_URL` (the default in `app.env`), the app runs jobs in-process. This pod then boots, consumes nothing and stays healthy. A cluster with a broker must set `NODE_RABBITMQ_URL` and its password file in `app.env`.
- Use `args`, not `command`. `command` would replace the image ENTRYPOINT (dumb-init, PID 1), and SIGTERM would stop reaching Node.
- The entry point is `src/worker.ts`, the heavy channels are defined in `src/infrastructure/adapters/job-kinds.ts`, and the shutdown sequence is implemented in `src/infrastructure/runtime/server-lifecycle.ts` (all per comments in the file). The compose `worker-heavy` service mirrors this deployment.
- Shutdown order: SIGTERM, consumers cancel, a lame-duck delay of 5 s, then roughly 3 s for running jobs to finish and ack, then exit 0. Keep the grace period above the delay plus that budget. Otherwise a SIGKILL can hit a job about to ack, and the job is redelivered (for example, a duplicate email).
- The heap cap (640 MB) sits below the 1Gi container limit because sharp's native buffers live outside the V8 heap. The container limit is the one that holds.
- No CPU limit is set on purpose: a throttled event loop looks like a hang.
- Liveness only checks that the process answers, never its dependencies.
- The `queue_jobs_dead_lettered_total` and `webhook_delivery_attempts_total` alert counters move only in the worker. The scrape uses `/observability/metrics` with the `metrics_token` bearer token. The default-deny NetworkPolicy blocks scrapers until they get their own allow rule.
