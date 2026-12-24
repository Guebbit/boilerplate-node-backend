---
source: k8s/base/cron.yaml
source_sha256: d82b7a9a2903b5ac26b34ae648a14c2c5bf494ec4c54308d8c006143c9f32ff3
context_sha256: 033a28a77ee8facdc0ab6098a69c5692593b7c594376e32788563e59e201e0af
generated_at: 2026-12-24T23:16:00.843048+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/cron.yaml

## Purpose
Defines the `cron` Deployment: a single supercronic scheduler that runs the module-declared jobs against the app image. It is one container, not a Kubernetes CronJob per schedule, so every job shares the same environment, volumes and health check as compose's `cron` service.

## Key elements
- **Deployment `cron`**: `replicas: 1` with `strategy: Recreate`. Two schedulers would run every job twice, and a rolling update would briefly run the old and new scheduler side by side.
- **Container `cron`** (image `boilerplate-app`):
  - It uses `args`, not `command`, so dumb-init (the image's ENTRYPOINT) stays PID 1.
  - It runs `node --import tsx scripts/ops/check-config.ts && exec supercronic -passthrough-logs -prometheus-listen-address 127.0.0.1:9746 /app/crontab`.
  - `check-config` runs first because supercronic stays alive even when every job would refuse a bad environment, so its health check alone would report that pod as healthy.
  - `exec` lets supercronic receive the stop signal.
- **Environment**: `envFrom` the `app-env` and `edge-env` ConfigMaps. `NODE_SERVICE_NAME=api-cron`.
- **Resources**: requests are 50m CPU and 640Mi memory. The limit is 4Gi memory, with no CPU limit.
- **Liveness probe**: an `exec` probe that runs `node -e fetch(...)` against `http://127.0.0.1:9746/health`. It starts after 30s, runs every 30s, has a 5s timeout, and fails after 3 failures.
- **Security**: the pod runs as non-root UID/GID 1000 with `fsGroup` 1000 and the `RuntimeDefault` seccomp profile. It does not mount a service account token. The container has a read-only root filesystem, no privilege escalation, and all capabilities dropped.
- **Volumes and mounts**:
  - `tmp`: an `emptyDir` limited to 64Mi, mounted at `/tmp`.
  - `secrets`: Secret `app-secrets` (mode 0444), mounted read-only at `/run/secrets`.
  - `data`: PVC `data`, mounted twice via `subPath`, at `/app/tmp/storage` (`storage`) and `/app/tmp/quarantine` (`quarantine`).
  - `crontab`: ConfigMap `crontab`, mounted read-only as the single file `/app/crontab`.

## Relationships
- **`app.yaml`**: the cron pod uses the same `app-env` ConfigMap, `app-secrets` Secret and `data` PVC, and the same `boilerplate-app` image. The comments say the jobs sweep the files the app writes (`reap:quarantine`, the exports), so cron needs the shared `data` claim. Without it the jobs walk an empty path and report nothing.
- **`media.yaml`**: the images live in the `media` bucket, which the `reap:orphaned-images` job reaches over S3 rather than through a mounted volume.
- **`kustomization.yaml`**: this is where the Deployment is registered in the base. The `crontab` and `app-env`/`edge-env` ConfigMaps it references are not defined in this file. The `crontab` ConfigMap is generated from `k8s/base/crontab`.

## Notes
- `k8s/base/crontab` is generated from the job declarations. Run `npm run regenerate` to update it rather than editing it by hand.
- The memory limit is large on purpose. supercronic starts each job as its own `node` process (about 560 MB each), and several jobs fire together at the minute and five-minute marks. A 1Gi limit was OOMKilled on the rig within minutes.
- The probe is an `exec` probe because supercronic listens only on loopback (127.0.0.1), which the kubelet's HTTP probe cannot reach. The image has no curl, so the probe uses `node -e fetch`.
- The `args` line is meant to match the `cron` service in `compose.production.yaml`.
