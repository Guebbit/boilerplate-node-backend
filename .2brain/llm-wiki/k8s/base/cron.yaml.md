---
source: k8s/base/cron.yaml
source_sha256: d82b7a9a2903b5ac26b34ae648a14c2c5bf494ec4c54308d8c006143c9f32ff3
context_sha256: 9a7dabda63cad63611273480d8b0812f2e02cc68b4a7d8d7d7a36ffcb3c156ff
generated_at: 2026-12-14T09:45:37.989230+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/cron.yaml

## Purpose
Defines the `cron` Deployment: a single pod that runs supercronic as the scheduler for the module-declared jobs, using the app image. It is one Deployment rather than a CronJob per schedule, so every job shares one environment, the same volumes and the same health check as compose's `cron` service.

## Key elements
- **Deployment `cron`** (`replicas: 1`, `strategy: Recreate`): exactly one scheduler at a time, so a rolling update never runs old and new schedulers side by side.
- **Container command**: `args` leaves dumb-init as PID 1 (the image's ENTRYPOINT). It runs `node --import tsx scripts/ops/check-config.ts`, then `exec supercronic -passthrough-logs -prometheus-listen-address 127.0.0.1:9746 /app/crontab`. The config check is there because supercronic stays alive even when every job would refuse a bad environment.
- **Image**: `boilerplate-app`, the same image as the app.
- **Environment**: `envFrom` the `app-env` and `edge-env` ConfigMaps, plus `NODE_SERVICE_NAME=api-cron`.
- **Resources**: requests are 50m CPU and 640Mi memory. The memory limit is 4Gi and there is no CPU limit. The limit covers the scheduler plus every concurrently running job, since each job is its own `node` process of about 560 MB.
- **Liveness probe**: an exec probe that runs `node -e fetch(http://127.0.0.1:9746/health)`. It is exec rather than httpGet because supercronic listens on loopback, which the kubelet cannot reach, and the image has no curl.
- **Security**: runs as non-root uid/gid 1000 with `fsGroup` 1000 and the RuntimeDefault seccomp profile. The root filesystem is read-only, privilege escalation is disallowed, all capabilities are dropped, and the service-account token is not mounted.
- **Volumes**:
  - `tmp`: an emptyDir capped at 64Mi, mounted at `/tmp`.
  - `secrets`: the Secret `app-secrets`, mounted read-only at `/run/secrets` with mode 0444.
  - `data`: the PVC `data`, mounted at `/app/tmp/storage` (subPath `storage`) and `/app/tmp/quarantine` (subPath `quarantine`).
  - `crontab`: the ConfigMap `crontab`, mounted read-only as the file `/app/crontab`.

## Relationships
- **k8s/base/app.yaml**: the cron pod shares the `app-env` ConfigMap, the `app-secrets` Secret, the `data` PVC and the app image with the app workload. It mounts the `storage` and `quarantine` subpaths of `data`, so jobs such as `reap:quarantine` and the exports sweep the same files the app writes. Both carry the `boilerplate/stage: app` label.
- **k8s/base/kustomization.yaml**: lists this file among the base resources. The `crontab` ConfigMap is not defined in this file, and neither are `edge-env`, `app-env` or the `data` PVC. They must be provided elsewhere in the base.

## Notes
- The crontab is generated from the job declarations. `npm run regenerate` writes `k8s/base/crontab`, which is mounted via the `crontab` ConfigMap.
- Do not scale `replicas` above 1. Jobs lease, but two schedulers would still start every job twice.
- The memory limit was raised from 1Gi because the pod was OOMKilled on the rig within minutes. Check the sizing before lowering it.
- The container args mirror the `cron` service in `compose.production.yaml`.
- Images live in the `media` bucket, which `reap:orphaned-images` reaches over S3, so they are not on the mounted volume.
