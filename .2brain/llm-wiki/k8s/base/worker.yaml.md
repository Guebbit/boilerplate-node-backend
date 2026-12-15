---
source: k8s/base/worker.yaml
source_sha256: 21e92865347c55d8efc89ba402c4727dcdf378186780ce1ede2f9e3a1f9816a5
context_sha256: 9a7dabda63cad63611273480d8b0812f2e02cc68b4a7d8d7d7a36ffcb3c156ff
generated_at: 2026-12-14T09:47:09.343690+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/worker.yaml

## Purpose
Kustomize base manifest for the queue consumers. It defines a `worker` Deployment and a `worker` Service. The worker runs the same image as `app` (`boilerplate-app`) but with a different entry point (`src/worker.ts`), and it takes the jobs `app` publishes (emails, image digests, webhook deliveries). It only has work to do when a broker is configured. Without `NODE_RABBITMQ_URL` in the app's env config, the app runs jobs in-process, and this pod starts, consumes nothing and stays healthy.

## Key elements
- **Deployment `worker`**
  - 1 replica by default. Extra replicas take jobs from the same queues with no coordination. Scale with `kubectl scale deployment worker --replicas=N`.
  - `RollingUpdate` with `maxSurge: 1` and `maxUnavailable: 0`, so the queue is never left unattended during a rollout.
  - `args: [node, --import, tsx, src/worker.ts]` replaces only the image CMD.
  - Config comes from `envFrom` the ConfigMaps `app-env` and `edge-env`. `NODE_SERVICE_NAME` is set to `api-worker`.
  - Resources: requests of 50m CPU and 640Mi memory, and a 1Gi memory limit. There is no CPU limit.
  - Hardening: pod-level `runAsNonRoot` (uid/gid 1000, `fsGroup` 1000) and a `RuntimeDefault` seccomp profile. Container-level read-only root filesystem, no privilege escalation, all capabilities dropped. `automountServiceAccountToken: false`.
  - Port `metrics` (3010). The `startupProbe` and `livenessProbe` both hit `GET /livez`. The startup probe allows 36 failures at a 5 s period.
  - Volumes:
    - `tmp`: an `emptyDir` capped at 64Mi, mounted at `/tmp`.
    - `secrets`: the `app-secrets` Secret, mounted read-only at `/run/secrets` with mode 0444.
    - `data`: the `data` PVC, mounted at `/app/tmp/storage` (subPath `storage`) and `/app/tmp/quarantine` (subPath `quarantine`).
- **Service `worker`**: ClusterIP on port 3010, targeting the named port `metrics`. It gives scrapers a stable address for `/observability/metrics`.

## Relationships
- **`app.yaml`**: the worker mirrors it. It uses the same image, the same `app-env`/`app-secrets` config, the same `data` claim and mount paths, and the same memory footprint (about 560 MB steady, per the comment referencing app.yaml).
- **`kustomization.yaml`**: includes this file in the base. The `app-env` and `edge-env` ConfigMaps that `envFrom` references and the `boilerplate-app` image are not defined here.

## Notes
- `terminationGracePeriodSeconds: 30` has to stay above the lame-duck delay (`NODE_SHUTDOWN_DELAY_MS`, 5 s) plus the queue's share of the teardown budget (20% of `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS`, about 3 s). If it doesn't, the kubelet can SIGKILL a job that was about to ack, and an email gets sent twice on every deploy. Shutdown logic is in `src/infrastructure/runtime/server-lifecycle.ts`.
- Use `args`, not `command`. `command` would replace the ENTRYPOINT (dumb-init, PID 1), and SIGTERM would stop reaching Node.
- The liveness probe checks only that the process answers, never a dependency.
- Two alert counters, `queue_jobs_dead_lettered_total` and `webhook_delivery_attempts_total`, move only in the worker, so the scrape has to reach this Service. It uses the bearer token from the `metrics_token` secret, the same as the API's.
- The default-deny NetworkPolicy blocks the scraper until the scraper has its own allow rule (see `docs/operate/deployment-hardening.md#on-kubernetes`).
- There is no CPU limit because a throttled event loop looks like a hang.
