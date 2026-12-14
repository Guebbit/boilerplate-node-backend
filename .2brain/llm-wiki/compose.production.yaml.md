---
source: compose.production.yaml
source_sha256: 6ea3528f0b77cc3b8955bff3c22cca473fadbc664d8ce7e4100eb5355e7f68eb
context_sha256: 28b7712848a30f57e5e93c9d139c460588bb45d71da3d643913d0e319a1f0373
generated_at: 2026-12-14T06:47:31.637333+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.production.yaml

## Purpose

This is the production Docker Compose stack for the API. It is layered on top of `compose.yaml`, which holds what both stacks share. It replaces the development stack in `compose.override.yaml`. The image it runs is built by the `runtime` stage of `docker/Dockerfile`. It mounts no source and publishes no database port. It stops at the four services the application cannot run without. One stack serves one client, and `COMPOSE_PROJECT_NAME` is the client's name.

## Key elements

- **Usage and deploy**
  - Always run with both files: `-f compose.yaml -f compose.production.yaml`. An explicit `-f` turns off the auto-load of `compose.override.yaml`.
  - `docker/deploy.sh <client>` builds, starts, health-checks and rolls back. It also supports `--rollback`.
  - `APP_IMAGE` names the image that `app`, `cron` and `setup` run. It has no default, so there is always a previous image to go back to.
  - Each client's `.env` and `secrets/` live in `clients/<name>/`, never in the image. Each service gets only its own secret files.
- **`x-logging` (`&logging`)** is merged into every service via `logging: *logging`.
  - The driver is `${CONTAINER_LOG_DRIVER:-json-file}`.
  - `max-size` is 10m and `max-file` is 5.
- **`x-hardening` (`&hardening`)** is merged into `app`, `worker`, `worker-heavy`, `cron` and `setup`.
  - It sets `read_only: true`, drops all capabilities and sets `no-new-privileges`.
  - It mounts a 64m `noexec,nosuid` tmpfs at `/tmp` for upload staging.
- **`x-data-hardening` (`&data-hardening`)** is merged into `database`, `mongo-rs-init`, `cache` and `queue`.
  - It drops all capabilities, then adds back `CHOWN`, `SETUID`, `SETGID`, `DAC_OVERRIDE` and `FOWNER`.
  - It sets `no-new-privileges`.
  - It does not set `read_only`, because the official entrypoints need a writable root.
- **`x-monitoring-hardening` (`&monitoring-hardening`)** drops all capabilities and sets `no-new-privileges`.
- **Profiles (all off by default)**
  - `monitoring`: Prometheus, Alertmanager and node_exporter.
    - They publish no host ports.
    - Alertmanager routing comes from the `ALERT_*` variables in the client's `.env`. With none set, alerts go to `null`.
  - `logs`: Loki and Alloy.
    - Requires `monitoring`.
    - Alloy reads container logs from `CONTAINER_LOGS_PATH`.
    - `ALLOY_AUDIT_FORWARD_CONFIG` forwards audit lines off the host. If unset, `/dev/null` is mounted and nothing leaves.
    - Loki's ruler loads `loki.app.rules.yaml`.
  - `backup`: the `backup` service.
    - It stays dormant while `BACKUP_REPOSITORY` is empty.
    - It runs in its own container with its own credentials, and it uses MongoDB's `backup` role.
    - `restore-drill` is a separate profile that restores the latest snapshot into a throwaway Mongo and compares counts.
- **`x-backup-env` (`&backup-env`)** is the shared `BACKUP_*` environment.
  - It covers the repository, schedule, retention (hourly 24, daily 7, weekly 4, monthly 6), check schedule and subset, heartbeat URL and `MONGO_BACKUP_USER`.
  - It also covers the media bucket settings, which default to `http://media:3900`, bucket `media` and region `garage`.
- **`x-app-env` (`&app-env`)** starts with `NODE_ENV: production`.
  - Service hostnames on the compose network are defaulted, so a client env file can point them at managed instances.
  - URLs carry no password. Passwords arrive as secret files that the config loader merges in.

## Relationships

- **`compose.yaml`**: the required base file. This file layers production settings on top of it, and the two are always passed together.
- **`compose.backup-server.yaml`**, **`github/workflows/dependency-drill.yml`** and **`github/workflows/image-scan.yml`**: the visible content does not show how this file interacts with them.
- **`docker/observability/alertmanager.config.template.yaml`**: Alertmanager renders its routing from `ALERT_*` knobs. The visible content does not show how this file mounts the template.

## Notes

- `setup` runs `deploy:setup` (indexes and the media bucket). It never runs the demo seeder, because `scenarios/apply.ts` refuses `NODE_ENV=production`. A production database starts empty.
- Telemetry is exported over OTLP to a collector that is deliberately not defined in this file.
- There is no Grafana. Point your own at Prometheus, and at Loki if you use `logs`.
- Named volumes (`storage`, `quarantine`) are not `noexec`. Only the `/tmp` tmpfs is.
- Podman deployments need `CONTAINER_LOG_DRIVER=k8s-file` and their own `CONTAINER_LOGS_PATH`. Podman's default `journald` driver writes no file.
- Running `docker compose` on a server without `-f` would load the development override.
- The backup login uses MongoDB's `backup` role, defined in `docker/mongo-init.js`.
