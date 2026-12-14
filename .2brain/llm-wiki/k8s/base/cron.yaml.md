---
source: k8s/base/cron.yaml
generated_at: 2026-12-14T06:57:26.936952+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/cron.yaml

## Purpose
Defines the `cron` Deployment: a single supercronic scheduler that runs the module-declared jobs against the app image. It is a single long-lived container, not one Kubernetes `CronJob` per schedule. That gives every job the same environment, volumes and health check as compose's `cron` service.

## Key elements
- **Deployment `cron`**: `replicas: 1` with `strategy: Recreate`, so two schedulers never run side by side. That would run every job twice.
- **Container command**: `sh -c` runs `node --import tsx scripts/ops/check-config.ts`, then `exec supercronic -passthrough-logs -prometheus-listen-address 127.0.0.1:9746 /app/crontab`.
  - `args` is used so dumb-init stays PID 1.
  - `check-config` runs first because supercronic would otherwise stay alive and look healthy even when every job refuses a bad environment.
  - `exec` lets supercronic receive the stop signal.
- **Image**: `boilerplate-app`.
- **Env**: `envFrom` the ConfigMaps `app-env` and `edge-env`, plus `NODE_SERVICE_NAME=api-cron`.
- **Resources**: requests are 50m CPU and 640Mi memory. The memory limit is 4Gi, with no CPU limit.
- **Liveness probe**: an exec probe that runs `node -e fetch('http://127.0.0.1:9746/health')`. It starts after 30s and runs every 30s, with a 5s timeout and 3 failures allowed.
- **Security**: runs as non-root 1000:1000 with `fsGroup` 1000 and a `RuntimeDefault` seccomp profile. It also sets a read-only root filesystem, no privilege escalation, all capabilities dropped, and `automountServiceAccountToken: false`.
- **Volumes and mounts**:
  - `tmp`: an `emptyDir` limited to 64Mi, mounted at `/tmp`.
  - `secrets`: Secret `app-secrets`, mounted read-only at `/run/secrets` with mode 0444.
  - `data`: PVC `data`, mounted twice. `subPath: storage` goes to `/app/tmp/storage` and `subPath: quarantine` goes to `/app/tmp/quarantine`.
  - `crontab`: ConfigMap `crontab`, mounted read-only at `/app/crontab` (`subPath: crontab`).

## Relationships
- **`app.yaml`**: shares the same image, `app-env`, `app-secrets` and `data` PVC. The cron jobs sweep files the app writes (quarantine, exports), so they need the same claim. Images live in the `media` bucket, which `reap:orphaned-images` reaches over S3.
- **`kustomization.yaml`**: lists this resource. It is also expected to supply the `crontab` ConfigMap, which the comments say is generated from `k8s/base/crontab` (written by `npm run regenerate`). The kustomization content is not shown here.
- **`networkpolicy.yaml`**: the pod carries the labels `app.kubernetes.io/name: cron` and `boilerplate/stage: app`, which network policies can select. The policy's rules are not visible from this file.

## Notes
- Do not raise `replicas` or switch to rolling updates. Duplicate schedulers would race on every job, although jobs lease.
- The 4Gi limit covers the scheduler and all concurrently running jobs. Each job is its own `node` process at about 560 MB, and several fire together on the minute and five-minute marks. A 1Gi limit was OOMKilled within minutes.
- The probe is an exec probe because supercronic listens only on loopback, which the kubelet's HTTP probe cannot reach. The image has no curl, hence `node -e fetch`.
- The command line is meant to match `compose.production.yaml`'s `cron` service.
- The root filesystem is read-only, so writable paths are limited to `/tmp` (64Mi) and the `data` mounts.
