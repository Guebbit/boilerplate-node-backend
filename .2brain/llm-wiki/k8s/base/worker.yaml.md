---
source: k8s/base/worker.yaml
source_sha256: 40d9f66e24dfba9128b28249e46067cb5088121243ac2dc7fb82c8bc6279143b
context_sha256: f106f39d06539331245fa25f75553e1899beb5e536b170018282c9736c4c3c50
generated_at: 2026-12-24T23:17:33.370257+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/worker.yaml

## Purpose
Kustomize base `Deployment` for the queue consumers. `app` publishes jobs (emails, image digests, webhook deliveries) and `worker` takes them. It uses the same image (`boilerplate-app`) as `app` but a different entry point, `src/worker.ts`. It mirrors Compose's `worker` service.

## Key elements
- **Deployment `worker`**: 1 replica, `RollingUpdate` with `maxSurge: 1` and `maxUnavailable: 0`. Scale it with `kubectl scale deployment worker --replicas=N`. Extra copies take jobs from the same queues with no coordination.
- **Container args**: `node --import tsx src/worker.ts`. It sets `args`, not `command`, so the image's ENTRYPOINT (dumb-init, PID 1) stays and SIGTERM still reaches Node.
- **Config**:
  - `envFrom` the `app-env` and `edge-env` ConfigMaps.
  - `NODE_SERVICE_NAME=api-worker`.
- **Resources**: requests are 50m CPU and 640Mi memory. The memory limit is 1Gi. There is no CPU limit on purpose, because a throttled event loop looks like a hang. The heap cap comes from `NODE_OPTIONS` in app.env.
- **Probes**: `startupProbe` (5 s period, 36 failures allowed) and `livenessProbe` (30 s period) both call `GET /livez` on the named port `http` (3010, `NODE_WORKER_PORT`). Liveness covers only whether the process answers, never a dependency. There is no readiness probe.
- **Security**:
  - Runs as non-root, UID/GID 1000, with the `RuntimeDefault` seccomp profile.
  - Read-only root filesystem, no privilege escalation, all capabilities dropped.
  - `automountServiceAccountToken: false`.
- **Volumes**:
  - `tmp`: an `emptyDir` capped at 64Mi.
  - `secrets`: Secret `app-secrets`, mounted read-only at `/run/secrets`, mode 0444.
  - `data`: PVC `data`, mounted at `/app/tmp/storage` (subPath `storage`) and `/app/tmp/quarantine` (subPath `quarantine`). These are the same claim and paths as `app`.

## Relationships
- `src/worker.ts` is the container entry point.
- `src/infrastructure/runtime/server-lifecycle.ts` implements the shutdown sequence that `terminationGracePeriodSeconds` is sized for.
- `k8s/base/kustomization.yaml` is the base file that pulls this manifest into the build. `k8s/overlays/kind/kustomization.yaml` builds on that base.
- `k8s/base/worker-heavy.yaml` is a sibling worker manifest. Nothing in this file refers to it directly.
- The `app-env`, `edge-env`, `app-secrets` and `data` resources are defined elsewhere. The `data` claim is shared with `app`.

## Notes
- **Broker requirement**: the worker only has work when `NODE_RABBITMQ_URL` is set, along with its password file, in app.env. Without it the app runs jobs in-process, and this pod boots, consumes nothing and stays healthy.
- **Shutdown budget**: SIGTERM cancels consumers at once. A 5 s lame-duck delay (`NODE_SHUTDOWN_DELAY_MS`) follows. Running jobs then get about 3 s (20 % of `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS`) to finish and ack, and any job still running is redelivered.
- **Grace period**: `terminationGracePeriodSeconds: 30` must stay above the delay plus the budget. Otherwise the kubelet SIGKILLs jobs that were about to ack, and emails get sent twice on every deploy.
- **Redelivery**: a job a stopping copy was running is redelivered, not lost. `maxUnavailable: 0` keeps the queue attended during rollouts.
- **Health checks**: see `docs/operate/health-checks.md`.
