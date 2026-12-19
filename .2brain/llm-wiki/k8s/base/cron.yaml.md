---
source: k8s/base/cron.yaml
generated_at: 2026-12-19T04:22:20.555692+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/cron.yaml

## Purpose
Defines the single-replica `cron` Deployment. It runs supercronic, which schedules the module-declared jobs against the same app image (`boilerplate-app`) as the main app. It is one Deployment, not a CronJob per schedule. That way every job shares one environment, set of volumes and health check, which mirrors compose's `cron` service.

## Key elements
- **Deployment `cron`**: `replicas: 1` with `strategy: Recreate`. Two schedulers would run every job twice, and a rolling update would briefly run the old and new scheduler side by side.
- **Container command**: `args` keeps dumb-init as PID 1 (the image's ENTRYPOINT). The command runs `node --import tsx scripts/ops/check-config.ts`, then `exec supercronic -passthrough-logs -prometheus-listen-address 127.0.0.1:9746 /app/crontab`.
  - `check-config` runs first because supercronic stays alive even when every job would refuse a bad environment. Its health check alone would call that pod healthy.
  - `exec` lets supercronic receive the stop signal.
  - The command matches `compose.production.yaml`'s `cron` service.
- **Config**: `envFrom` loads the ConfigMaps `app-env` and `edge-env`. `NODE_SERVICE_NAME` is set to `api-cron`.
- **Resources**: requests are 50m CPU and 640Mi memory. The memory limit is 4Gi, with no CPU limit. The limit covers the scheduler plus every job running at once, because each job is its own `node` process of about 560 MB. 1Gi was OOMKilled.
- **Security**: the pod runs as non-root with uid/gid/fsGroup 1000, the `RuntimeDefault` seccomp profile, and no service account token. The container has a read-only root filesystem, no privilege escalation and all capabilities dropped.
- **Liveness probe**: an `exec` probe that runs `node -e fetch(...)` against `http://127.0.0.1:9746/health`. It uses `exec` rather than `httpGet` because the kubelet cannot reach a loopback-only listener, and the image has no curl. Settings are a 30s initial delay, a 30s period, a 5s timeout and 3 failures.
- **Volumes**:
  - `tmp`: an `emptyDir` limited to 64Mi, mounted at `/tmp`.
  - `secrets`: the Secret `app-secrets`, mounted read-only at `/run/secrets` with mode 0444.
  - `data`: the PVC `data`, mounted twice via subPaths, as `storage` at `/app/tmp/storage` and `quarantine` at `/app/tmp/quarantine`.
  - `crontab`: the ConfigMap `crontab`, mounted read-only at `/app/crontab` via `subPath: crontab`.

## Relationships
- **`kustomization.yaml`** lists this manifest as a resource. The `app-env`, `edge-env`, `crontab` and `app-secrets` objects and the `data` PVC referenced here must be provided there or by sibling manifests. The `boilerplate-app` image name is a placeholder that kustomize can override.
- **`app.yaml`** is the sibling app Deployment. It shares the image, the `app-env` and `edge-env` ConfigMaps, `app-secrets`, and the `data` PVC. Cron mounts the same files the app writes, so the jobs can sweep them. Both use the `boilerplate/stage: app` label.
- **`networkpolicy.yaml`** governs this pod's traffic. The pod carries the labels `app.kubernetes.io/name: cron` and `boilerplate/stage: app`, which policies can select on.

## Notes
- The crontab is generated from the job declarations. `npm run regenerate` writes `k8s/base/crontab`, which becomes the `crontab` ConfigMap. Edit the job declarations rather than the crontab.
- The jobs depend on the shared `data` volume. Without the claim, `reap:quarantine` and the exports walk an empty path and report nothing. `reap:orphaned-images` reaches the images over S3, in the `media` bucket.
- Never raise `replicas` above 1, and don't switch the strategy to `RollingUpdate`.
- Because `readOnlyRootFilesystem` is set, the only writable paths are the `/tmp` emptyDir and the two `data` subPath mounts.
