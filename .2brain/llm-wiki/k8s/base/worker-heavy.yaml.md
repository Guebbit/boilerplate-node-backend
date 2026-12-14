---
source: k8s/base/worker-heavy.yaml
source_sha256: 46e90a8e290664738675ceef62a79e5aa6d500c755038503fcd4073c451ee8b4
context_sha256: 2a94cdad5e74a0e4eef7756d8e42dcd2a41ed1e1c6464b83f5c9b4ba7604f9cc
generated_at: 2026-12-14T06:58:50.013951+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/worker-heavy.yaml

## Purpose
A Kubernetes `Deployment` for the CPU- and memory-bound queue consumers (image digests, whole-account exports). It runs one job at a time under a memory cap. It exists so that bursts of heavy work don't starve light jobs such as mail, which the `worker` deployment handles. It uses the same image and entry point as `worker`. Only `NODE_WORKER_ROLE=heavy` differs. Compose has an equivalent `worker-heavy` service.

## Key elements
- **Deployment `worker-heavy`**: 1 replica by default, labelled `app.kubernetes.io/name: worker-heavy` and `boilerplate/stage: app`. Scale it with `kubectl scale deployment worker-heavy --replicas=N`. Extra copies take jobs from the same queues with no coordination.
- **Rolling update**: `maxSurge: 1`, `maxUnavailable: 0`, so the queue is never left unattended during a rollout.
- **Container `worker-heavy`**:
  - Image is `boilerplate-app`, with `args: [node, --import, tsx, src/worker.ts]`.
  - It uses `args` rather than `command`, so the image's ENTRYPOINT (dumb-init, PID 1) stays and SIGTERM still reaches Node.
- **Environment**:
  - `envFrom` loads the ConfigMaps `app-env` and `edge-env`.
  - `NODE_SERVICE_NAME=api-worker-heavy`.
  - `NODE_WORKER_ROLE=heavy` selects the heavy channels only (`src/infrastructure/adapters/job-kinds.ts`).
  - `NODE_OPTIONS=--max-old-space-size=640` caps the V8 heap.
- **Resources**: requests are 50m CPU and 640Mi memory. The memory limit is 1Gi. There is no CPU limit.
- **Probes and port**: container port `http` (3010, the worker's own port). Both `startupProbe` (5 s period, up to 36 failures) and `livenessProbe` (30 s period, 3 failures) call `GET /livez`. There is no readiness probe.
- **Security**: pod-level non-root user and group 1000, `fsGroup` 1000, a `RuntimeDefault` seccomp profile and no service-account token. The container has a read-only root filesystem, no privilege escalation and all capabilities dropped.
- **Volumes**:
  - `tmp`: an `emptyDir` limited to 64Mi, mounted at `/tmp`.
  - `secrets`: the Secret `app-secrets`, mode 0444, mounted read-only at `/run/secrets`.
  - `data`: the PVC `data`, mounted at `/app/tmp/storage` (subPath `storage`) and `/app/tmp/quarantine` (subPath `quarantine`).

## Relationships
- **`k8s/base/worker.yaml`**: the light/external-job counterpart. It shares the image, entry point and `app-env`/`edge-env` config. This file differs by `NODE_WORKER_ROLE=heavy` and its resource and memory settings.
- **`k8s/base/kustomization.yaml`**: the base kustomization that includes this manifest.
- **`k8s/base/networkpolicy.yaml`**: network policy that can apply to this pod. It matches pods through labels such as `boilerplate/stage: app`, but the selectors aren't visible in this file.
- **ConfigMaps `app-env` and `edge-env`, Secret `app-secrets` and PVC `data`**: these are defined elsewhere. The `data` claim and paths are the same as `app`'s.

## Notes
- Without `NODE_RABBITMQ_URL` in `app.env` (the rig's default), the app runs jobs in its own process. This pod then boots, consumes nothing and stays healthy. A cluster with a broker sets `NODE_RABBITMQ_URL` and its password file in `app.env`.
- Shutdown sequence: SIGTERM, consumers cancel, a lame-duck delay (`NODE_SHUTDOWN_DELAY_MS`, 5 s), then running jobs get about 3 s (20 % of `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS`) to finish and ack. A job still running after that is redelivered. `terminationGracePeriodSeconds: 30` must stay above the delay plus that budget. Otherwise the kubelet SIGKILLs a job about to ack, and an email is sent twice on every deploy. See `src/infrastructure/runtime/server-lifecycle.ts`.
- The heap cap (640 MB) is deliberately under the 1Gi container limit. sharp's native buffers sit outside the heap, so the container limit is the one that holds.
- There is no CPU limit because a throttled event loop looks like a hang.
- Liveness only checks that the process answers. It never checks a dependency (`docs/operate/health-checks.md`).
