---
source: k8s/base/worker-heavy.yaml
source_sha256: cfd251320cae4aeda0fcaaa51be48341ad1c4eeb7f69610163f137532e85cfd4
context_sha256: bbb2cd065d36ce7b2818c3400b421a6204eca81256d9575df352d1b38f24f961
generated_at: 2026-12-24T23:26:14.886555+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/worker-heavy.yaml

## Purpose
Kustomize base manifest for the `worker-heavy` queue consumer: a Deployment plus a metrics Service. It handles the CPU- and memory-bound jobs (image digests, whole-account exports), one at a time under a memory cap. This keeps bursts of those jobs from starving the light jobs (mail, webhook deliveries) that the sibling `worker` takes. It uses the same image and entry point as `worker`. Only `NODE_WORKER_ROLE=heavy` differs.

## Key elements
- **Deployment `worker-heavy`**
  - 1 replica by default. Scale it with `kubectl scale`.
  - Rolling update with `maxSurge: 1` and `maxUnavailable: 0`.
  - Container `worker-heavy`, image `boilerplate-app`.
  - `args` runs `node --import tsx src/worker.ts`. It uses `args` rather than `command` so the image's ENTRYPOINT (dumb-init) stays PID 1 and SIGTERM reaches Node.
  - Env comes from the `app-env` and `edge-env` ConfigMaps, plus:
    - `NODE_SERVICE_NAME=api-worker-heavy`
    - `NODE_WORKER_ROLE=heavy`
    - `NODE_OPTIONS=--max-old-space-size=640`
  - Resources: requests of 50m CPU and 640Mi memory, and a 1Gi memory limit. There is no CPU limit.
  - Port `metrics` (3010) serves `/livez`. The `startupProbe` and `livenessProbe` both hit it.
  - Hardening: non-root user/group 1000, `seccompProfile: RuntimeDefault`, read-only root filesystem, no privilege escalation, all capabilities dropped, and no service-account token mounted.
  - Volumes:
    - `/tmp` is an `emptyDir` (64Mi).
    - `/run/secrets` is the `app-secrets` Secret (mode 0444, read-only).
    - The `data` PVC claim is mounted at `/app/tmp/storage` (subPath `storage`) and `/app/tmp/quarantine` (subPath `quarantine`).
- **Service `worker-heavy`**: a ClusterIP Service on port 3010 that targets the `metrics` port. A scraper uses it to reach `/observability/metrics`, with a bearer token from the `metrics_token` secret.

## Relationships
- **`k8s/base/kustomization.yaml`**: presumably lists this file as a resource. Its contents aren't shown here.
- **`k8s/base/app.yaml`**: the `app` workload. This file uses the same `data` claim and paths, the same `app-env`/`edge-env` ConfigMaps and the same `app-secrets` Secret. Its memory limit is sized from app.yaml's ~560 MB steady-state figure.
- **`k8s/overlays/kind/kustomization.yaml`**: the kind overlay builds on this base. Its contents aren't shown here.

## Notes
- The pod needs a broker to do any work. Without `NODE_RABBITMQ_URL` in `app.env` (the default for the rig), the app runs jobs in-process. This pod then boots, consumes nothing and stays healthy.
- The V8 heap cap (640 MB) sits below the container limit (1Gi) on purpose. sharp's native buffers live outside the heap, so the container limit is the one that holds.
- `terminationGracePeriodSeconds: 30` must stay above the shutdown delay (5 s) plus the queue's share of the teardown budget (about 3 s). Otherwise the kubelet SIGKILLs a job that was about to ack, and its email is sent twice on every deploy.
- Liveness only checks that the process answers. It never checks a dependency.
- Two alert counters (`queue_jobs_dead_lettered_total`, `webhook_delivery_attempts_total`) move only in the worker, so the scrape must reach it. The default-deny NetworkPolicy blocks scrapers until an explicit allow rule exists.
