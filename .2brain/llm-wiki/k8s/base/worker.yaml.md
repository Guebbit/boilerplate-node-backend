---
source: k8s/base/worker.yaml
source_sha256: 40d9f66e24dfba9128b28249e46067cb5088121243ac2dc7fb82c8bc6279143b
context_sha256: 89e0af1f67ac0f04294f4edb9b355192192945066889de53d720394444f55e0f
generated_at: 2026-12-19T04:22:42.400307+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/worker.yaml

## Purpose
Kustomize base Deployment for `worker`, the queue consumers. `app` publishes a job (an email, an image digest, a webhook delivery) and this pod takes it. It runs the same image as `app` (`boilerplate-app`) with a different entry point, `src/worker.ts`. It mirrors Compose's `worker` service.

## Key elements
- **Deployment `worker`**: 1 replica. Labeled `app.kubernetes.io/name: worker` and `boilerplate/stage: app`. Scale it with `kubectl scale deployment worker --replicas=N`. Extra copies consume the same queues with no coordination.
- **Rolling update**: `maxSurge: 1`, `maxUnavailable: 0`, so the queue is never left unattended while a new copy boots.
- **Container args**: `node --import tsx src/worker.ts`. It sets `args`, not `command`, so the image's ENTRYPOINT (dumb-init, PID 1) stays and SIGTERM still reaches Node.
- **Config**: `envFrom` pulls in the ConfigMaps `app-env` and `edge-env`. It also sets `NODE_SERVICE_NAME=api-worker`.
- **Resources**: requests are 50m CPU and 640Mi memory. The memory limit is 1Gi. There is deliberately no CPU limit, because a throttled event loop looks like a hang. The heap cap comes from `NODE_OPTIONS` in `app.env`.
- **Probes**: port `http` (3010, `NODE_WORKER_PORT`) serves `GET /livez`. The `startupProbe` checks every 5s and allows 36 failures. The `livenessProbe` checks every 30s and allows 3 failures. Liveness means "the process answers" and never checks a dependency.
- **Hardening**: the pod runs as non-root with UID/GID/fsGroup 1000 and a `RuntimeDefault` seccomp profile. It does not mount the service account token. The container has a read-only root filesystem, no privilege escalation, and all capabilities dropped.
- **Volumes**:
  - `tmp`: an emptyDir capped at 64Mi, mounted at `/tmp`.
  - `secrets`: Secret `app-secrets`, mounted read-only at `/run/secrets` with mode 0444.
  - `data`: PVC `data`, mounted twice via subPaths: `storage` at `/app/tmp/storage` and `quarantine` at `/app/tmp/quarantine`. These are the same claim and paths as `app`.

## Relationships
- **`app.yaml`**: same image and module graph, so the memory footprint (~560 MB steady) is taken from it. It shares the `data` PVC, the `app-env` and `edge-env` ConfigMaps, and the `app-secrets` Secret. `app` publishes the jobs this worker consumes.
- **`kustomization.yaml`**: presumably lists this file as a base resource. The file content doesn't show this.
- **`networkpolicy.yaml`** and **`worker-heavy.yaml`**: this file doesn't reference either one.

## Notes
- **No broker means no work.** If `NODE_RABBITMQ_URL` is unset (the default in `app.env`), the app runs its jobs in-process. This pod still boots, consumes nothing, and stays healthy. A cluster with a broker must set `NODE_RABBITMQ_URL` and its password file in `app.env`.
- **Shutdown timing.** On SIGTERM the sequence is:
  1. Consumers cancel at once.
  2. A lame-duck delay runs (`NODE_SHUTDOWN_DELAY_MS`, 5 s).
  3. Running jobs get about 3 s (20 % of `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS`) to finish and ack. A job still running then is redelivered.
  4. The process exits 0.

  `terminationGracePeriodSeconds: 30` must stay above the delay plus that budget. Otherwise the kubelet SIGKILLs a job that was about to ack, and an email is sent twice on every deploy. The logic is in `src/infrastructure/runtime/server-lifecycle.ts`.
- Jobs killed during a stop are redelivered, not lost.
