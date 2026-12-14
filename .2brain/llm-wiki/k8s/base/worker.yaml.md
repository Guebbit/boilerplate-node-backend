---
source: k8s/base/worker.yaml
generated_at: 2026-12-14T06:59:06.810632+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/worker.yaml

## Purpose
Kubernetes Deployment for `worker`, the queue consumer. `app` publishes jobs (emails, image digests, webhook deliveries) and this pod takes them. It uses the same image as `app` (`boilerplate-app`) but starts a different entry point, `src/worker.ts`. It mirrors Compose's `worker` service.

## Key elements
- **Deployment `worker`**: 1 replica by default. Scale it with `kubectl scale deployment worker --replicas=N`. Extra copies consume the same queues with no coordination.
- **Rollout strategy**: `RollingUpdate` with `maxSurge: 1` and `maxUnavailable: 0`, so the queue is never left unattended during a deploy.
- **Container `args`**: `node --import tsx src/worker.ts`. It sets `args`, not `command`, so the image's ENTRYPOINT (dumb-init) stays PID 1 and SIGTERM still reaches Node.
- **Config**: `envFrom` pulls in the ConfigMaps `app-env` and `edge-env`. `NODE_SERVICE_NAME=api-worker` is set explicitly.
- **Resources**: requests are 50m CPU and 640Mi memory. The memory limit is 1Gi and there is no CPU limit.
- **Probes**: the `http` port is 3010 (`NODE_WORKER_PORT`). `startupProbe` and `livenessProbe` both hit `GET /livez`. The startup probe allows 36 failures at a 5s period. The liveness probe runs every 30s.
- **Hardening**:
  - Pod level: `runAsNonRoot` with uid/gid/fsGroup 1000, `RuntimeDefault` seccomp, and `automountServiceAccountToken: false`.
  - Container level: `readOnlyRootFilesystem`, no privilege escalation, and all capabilities dropped.
- **Volumes**:
  - `tmp`: a 64Mi emptyDir at `/tmp`.
  - `secrets`: Secret `app-secrets`, mounted read-only at `/run/secrets` with mode 0444.
  - `data`: PVC `data`, mounted twice by subPath at `/app/tmp/storage` (`storage`) and `/app/tmp/quarantine` (`quarantine`).

## Relationships
- **`app.yaml`**: the publisher. The worker uses the same image, the same `app-env` ConfigMap and `app-secrets`, and the same `data` PVC and paths. Its memory sizing follows the footprint documented in `app.yaml` (~560 MB steady).
- **`kustomization.yaml`**: the file that includes this resource. The `boilerplate-app` image name is a placeholder that the kustomization is presumably expected to resolve.
- **`networkpolicy.yaml`**: the pod carries the label `app.kubernetes.io/name: worker`, which a policy can select on. The policy's contents aren't visible here.
- **`worker-heavy.yaml`**: a sibling worker manifest. How it differs isn't shown in this file.

## Notes
- **Without a broker**: if `NODE_RABBITMQ_URL` is unset in `app.env` (the rig's default), the app runs jobs in-process. This pod then boots, consumes nothing and stays healthy. A cluster with a broker sets that variable and its password file in `app.env`.
- **Shutdown timing**: on SIGTERM, consumers cancel immediately. A lame-duck delay follows (`NODE_SHUTDOWN_DELAY_MS`, 5s). Running jobs then get about 3s (20% of `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS`) to finish and ack, and any job still running is redelivered. `terminationGracePeriodSeconds: 30` must stay above delay plus budget. Otherwise the kubelet SIGKILLs a job about to ack, and an email is sent twice on every deploy. See `src/infrastructure/runtime/server-lifecycle.ts`.
- **Liveness**: it only checks that the process answers, never a dependency (`docs/operate/health-checks.md`).
- **No CPU limit**: this is deliberate, because a throttled event loop looks like a hang. The heap cap comes from `NODE_OPTIONS` in `app.env`.
