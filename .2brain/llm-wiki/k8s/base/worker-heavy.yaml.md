---
source: k8s/base/worker-heavy.yaml
source_sha256: 46e90a8e290664738675ceef62a79e5aa6d500c755038503fcd4073c451ee8b4
context_sha256: 19b85590b3aaf28c8620979efba922b626b3e858f8d391d0d3f67e919762a893
generated_at: 2026-12-24T23:17:24.329564+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/worker-heavy.yaml

## Purpose
A Kubernetes Deployment for the CPU- and memory-bound queue consumers (image digests, whole-account exports). It runs one job at a time under a memory cap. The sibling `worker` Deployment takes the light and external jobs (mail, webhook deliveries), so a burst of uploads can't starve a reset mail. It uses the same image and entry point as `worker`, and only `NODE_WORKER_ROLE=heavy` differs. Compose has an equivalent `worker-heavy` service.

## Key elements
- **Deployment `worker-heavy`**: 1 replica by default. Labelled `app.kubernetes.io/name: worker-heavy` and `boilerplate/stage: app`.
- **Rollout strategy**: RollingUpdate with `maxSurge: 1` and `maxUnavailable: 0`, so the queue is never left unattended while a new copy boots.
- **Container `worker-heavy`**:
  - Image `boilerplate-app`.
  - `args: node --import tsx src/worker.ts`. It uses `args`, not `command`, so the image's ENTRYPOINT (dumb-init, PID 1) stays and SIGTERM still reaches Node.
- **Config**:
  - `envFrom` loads the ConfigMaps `app-env` and `edge-env`.
  - `NODE_SERVICE_NAME=api-worker-heavy`.
  - `NODE_WORKER_ROLE=heavy` selects the heavy channels only (`src/infrastructure/adapters/job-kinds.ts`).
  - `NODE_OPTIONS=--max-old-space-size=640` caps the V8 heap.
- **Resources**: requests `cpu: 50m` and `memory: 640Mi`. The limit is `memory: 1Gi` with no CPU limit, because a throttled event loop looks like a hang.
- **Probes**: `startupProbe` (period 5s, 36 failures allowed) and `livenessProbe` (period 30s) both call `GET /livez` on port 3010 (`http`).
- **Security**:
  - Pod: `runAsNonRoot`, uid/gid/fsGroup 1000, seccomp `RuntimeDefault`, `automountServiceAccountToken: false`.
  - Container: read-only root filesystem, no privilege escalation, all capabilities dropped.
- **Volumes**:
  - `tmp`: emptyDir, 64Mi, mounted at `/tmp`.
  - `secrets`: Secret `app-secrets`, mode 0444, mounted read-only at `/run/secrets`.
  - `data`: PVC `data`, with subPaths `storage` → `/app/tmp/storage` and `quarantine` → `/app/tmp/quarantine`.

## Relationships
- **`src/worker.ts`**: the entry point the container runs. It serves `/livez` on `NODE_WORKER_PORT` (default 3010) and consumes jobs according to `NODE_WORKER_ROLE`.
- **`k8s/base/worker.yaml`**: the light/external counterpart. It has the same image and entry point and a different role.
- **`src/infrastructure/runtime/server-lifecycle.ts`**: implements the shutdown sequence that `terminationGracePeriodSeconds` is sized for (see Notes).
- **`k8s/base/kustomization.yaml`**: lists this manifest in the base.
- **`k8s/overlays/kind/kustomization.yaml`**: the kind overlay builds on the base. The file itself shows no overlay-specific behavior.
- **Other objects**: it references the ConfigMaps `app-env` and `edge-env`, the Secret `app-secrets`, and the PVC `data`. The file's comments say the PVC claim and paths are the same as `app`'s.

## Notes
- **A broker is required.** Without `NODE_RABBITMQ_URL` (the default in `app.env`, and the rig's default), the app runs jobs in its own process. This pod then boots, consumes nothing and stays healthy. A cluster with a broker must set `NODE_RABBITMQ_URL` and its password file in `app.env`.
- **Shutdown timing.**
  1. SIGTERM makes the consumers cancel at once.
  2. A lame-duck delay follows (`NODE_SHUTDOWN_DELAY_MS`, 5 s).
  3. Running jobs get about 3 s (20 % of `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS`) to finish and ack. A job still running is redelivered.
  4. The process exits 0.

  Keep `terminationGracePeriodSeconds` (30) above delay plus budget. Otherwise the kubelet SIGKILLs a job that was about to ack, and an email is sent twice on every deploy.
- **Memory limit.** The heap cap (640) sits below the 1Gi container limit because sharp's native buffers live outside the heap, so the container limit is the one that holds. The comments size the limit as the app's module graph (~560 MB steady) plus one image decode or export at a time.
- **Scaling.** Extra replicas take jobs off the same queues with no coordination. Scale with `kubectl scale deployment worker-heavy --replicas=N`.
- **Liveness.** It means "the process answers" and never checks a dependency (`docs/operate/health-checks.md`).
