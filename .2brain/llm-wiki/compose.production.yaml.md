---
source: compose.production.yaml
source_sha256: 9ddf4b7b321f94eb5b77c63dcf4c510ff9d64a2f3e09d24806481e8c4c550ca8
context_sha256: 28b7712848a30f57e5e93c9d139c460588bb45d71da3d643913d0e319a1f0373
generated_at: 2026-12-19T04:18:31.296581+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.production.yaml

## Purpose

The production Docker Compose stack for the API. It is layered on top of `compose.yaml`, which holds the services and image pins both stacks share. It replaces the development stack (`compose.override.yaml`). It runs a prebuilt image, mounts no source, publishes no database port to the host, and starts only the four services the application needs. One stack serves one client, so many clients means many stacks. The client's `.env` and `secrets/` live in `clients/<name>/`, outside the image.

## Key elements

- **Invocation**: always run with both files, `-f compose.yaml -f compose.production.yaml`. An explicit `-f` stops `compose.override.yaml` from auto-loading. `docker/deploy.sh <client>` does this. It builds, starts, health-checks and rolls back, and it also supports `--rollback`.
- **`APP_IMAGE`**: names the image that `app`, `cron` and `setup` run. It has no default, so there is always a prior tag to roll back to. `deploy.sh` sets it.
- **`COMPOSE_PROJECT_NAME`**: the client's name. It namespaces containers, networks and volumes, and it selects that client's config.
- **`setup` service**: runs `deploy:setup` (indexes and the media bucket). It never runs the demo seeder, because `scenarios/apply.ts` refuses `NODE_ENV=production`.
- **YAML anchors** (reusable blocks merged into services):
  - `x-logging`: the `json-file` driver by default, overridable with `CONTAINER_LOG_DRIVER` for Podman. Each container is capped at 5 files of 10 MB.
  - `x-hardening`: `read_only`, `cap_drop: ALL`, `no-new-privileges`, and a 64 MB `noexec,nosuid` tmpfs at `/tmp` for upload staging. Merged into `app`, `worker`, `worker-heavy`, `cron` and `setup`.
  - `x-data-hardening`: drops all capabilities and adds back `CHOWN`, `SETUID`, `SETGID`, `DAC_OVERRIDE` and `FOWNER`. It is not `read_only`. Merged into `database`, `mongo-rs-init`, `cache` and `queue`.
  - `x-monitoring-hardening`: drops all capabilities and sets `no-new-privileges`.
  - `x-backup-env`: the `BACKUP_*` settings for the backup service (repository, schedule, retention, heartbeat URL, media bucket details). Most have defaults.
  - `x-app-env`: the shared app environment, with `NODE_ENV=production`. Service hostnames are defaulted so a client env file can point them at managed instances. URLs carry no passwords, which arrive as secret files.
- **Compose profiles** (all off by default, selected through `COMPOSE_PROFILES`):
  - `monitoring`: Prometheus, Alertmanager and node_exporter. They publish no host ports. Alertmanager routes to `null`, which notifies no one, unless the `ALERT_*` knobs are set.
  - `logs`: Loki and Alloy. This profile requires `monitoring`. Alloy reads container log files under `CONTAINER_LOGS_PATH`. `ALLOY_AUDIT_FORWARD_CONFIG` can forward audit lines off the host. Loki's ruler loads `loki.app.rules.yaml`.
  - `backup`: a dedicated `backup` container that idles while `BACKUP_REPOSITORY` is empty. It uses MongoDB's read-only `backup` role and holds the restic and repository credentials itself.
  - `restore-drill`: restores the latest snapshot into a throwaway Mongo and compares counts.

## Relationships

- **`compose.yaml`**: the base file this one overlays. It supplies the shared service names, the `app` build and the common image pins.
- **`compose.backup-server.yaml`**: a neighboring compose file in the dependency graph. The visible part of this file does not show how they interact.
- **`docker/observability/alertmanager.config.template.yaml`**: Alertmanager renders its routing from this template using the `ALERT_*` knobs in the client's `.env`.
- **`github/workflows/dependency-drill.yml`** and **`github/workflows/image-scan.yml`**: CI workflows linked to this file in the graph. The visible part of this file does not show how they use it.

## Notes

- A bare `docker compose up` on a server would load the development override. Always name both files.
- The telemetry collector is deliberately not defined here. The header says telemetry is exported over OTLP to an external collector and points to a note at the bottom of the file.
- `read_only` is deliberately omitted on the data services. It would break `mongo-entrypoint.sh`'s `chown` and the config files those services write.
- Named volumes (`storage`, `quarantine`) are mounted `exec`, which is Docker's default. Only the `/tmp` tmpfs is `noexec`.
- Alloy can read the logs of every container on the host, so treat it as inside the client's trust boundary.
- Prometheus and Alertmanager have web UIs with no login. This is why they publish no ports.
- Grafana is not included because of its memory cost. Point your own instance at Prometheus, and at Loki if `logs` is enabled.
