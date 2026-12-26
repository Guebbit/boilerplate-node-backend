---
source: k8s/base/worker.yaml
source_sha256: 21e92865347c55d8efc89ba402c4727dcdf378186780ce1ede2f9e3a1f9816a5
context_sha256: bbb2cd065d36ce7b2818c3400b421a6204eca81256d9575df352d1b38f24f961
generated_at: 2026-12-24T23:26:31.193012+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/worker.yaml

## Purpose
Kustomize base manifest for the queue consumer. It defines a `worker` Deployment and a `worker` Service. The Deployment runs the same image as `app` (`boilerplate-app`) with a different entry point (`src/worker.ts`). It takes jobs that `app` publishes, such as emails, image digests and webhook deliveries.

## Key elements
- **Deployment `worker`**
  - 1 replica. Extra replicas consume the same queues without coordination.
  - Rolling update with `maxSurge: 1` and `maxUnavailable: 0`.
  - `args` runs `node --import tsx src/worker.ts`. It sets `args` and not `command`, so the image's ENTRYPOINT (dumb-init, PID 1) stays and SIGTERM still reaches Node.
  - Config comes from the `app-env` and `edge-env` ConfigMaps via `envFrom`. It sets `NODE_SERVICE_NAME=api-worker`.
  - Resources: requests of 50m CPU and 640Mi memory, and a 1Gi memory limit. There is deliberately no CPU limit, because throttling looks like a hang.
  - Hardening: `automountServiceAccountToken: false`, non-root user and group 1000, `RuntimeDefault` seccomp, read-only root filesystem, no privilege escalation, all capabilities dropped.
  - Port `metrics` (3010). The startup probe and the liveness probe both use `GET /livez`. The startup probe allows 36 failures at a 5s period. The liveness probe runs every 30s.
  - Volumes:
    - `tmp`: emptyDir, 64Mi, mounted at `/tmp`.
    - `secrets`: the `app-secrets` Secret, mounted read-only at `/run/secrets` with mode 0444.
    - `data`: the `data` PVC, mounted via `subPath` at `/app/tmp/storage` and `/app/tmp/quarantine`.
- **Service `worker`**: ClusterIP on port 3010, targeting the `metrics` port. A scraper reaches `/observability/metrics` through it.

## Relationships
- **`k8s/base/app.yaml`**: The worker uses the same image, the same `app-env` ConfigMap, the same `app-secrets` Secret and the same `data` PVC with the same mount paths. Its memory sizing follows `app`'s footprint of about 560 MB steady.
- **`k8s/base/kustomization.yaml`**: Lists this file as a resource of the base. It also supplies the `boilerplate-app` image and the `app-env`, `edge-env`, `app-secrets` and `data` objects that this file references.
- **`k8s/overlays/kind/kustomization.yaml`**: The kind overlay builds on this base. It is the "rig" whose default config leaves `NODE_RABBITMQ_URL` unset.

## Notes
- With no `NODE_RABBITMQ_URL` (the rig default), the app runs jobs in its own process. The worker pod then boots, consumes nothing and stays healthy. A cluster with a broker sets `NODE_RABBITMQ_URL` and its password file in `app.env`.
- Shutdown order: SIGTERM, consumers cancel, a 5s lame-duck delay (`NODE_SHUTDOWN_DELAY_MS`), then about 3s for running jobs to finish (20% of `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS`). Any job still running after that is redelivered. Keep `terminationGracePeriodSeconds` (30) above the delay plus the budget. If it is lower, the kubelet can SIGKILL a job just before it acks, and the email goes out twice.
- Two alert counters, `queue_jobs_dead_lettered_total` and `webhook_delivery_attempts_total`, move only in the worker. Scrapes must therefore reach the worker. They need a bearer token (the `metrics_token` secret, shared with the API).
- The default-deny NetworkPolicy blocks scrapers until they get their own allow rule.
- Liveness only checks that the process answers. It never checks a dependency.
