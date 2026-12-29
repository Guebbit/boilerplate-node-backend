---
source: compose.production.yaml
source_sha256: d36e2923e6d77f3bd97b09cffcc88829212ce5cddcc3f73e63bcb0355497aff0
context_sha256: ee60d640bf2f01fb825c9fbc73f8efa3cf83ce7af90f75c68b8481fe8258fc42
generated_at: 2026-12-29T05:02:26.948758+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.production.yaml

## Purpose

This is the production Docker Compose file for the API. It is layered on top of `compose.yaml`, which holds what both stacks share. It runs the image from the `runtime` stage of `docker/Dockerfile` and mounts no source. It publishes no database port to the host. It starts only the app's services, plus their stores under the `bundled` profile. Its `setup` service runs `deploy:setup` (the indexes and the media bucket) and never the demo seeder. One stack serves one client, selected by `COMPOSE_PROJECT_NAME`.

## Key elements

- **Usage**: always run with both files: `-f compose.yaml -f compose.production.yaml`. `docker/deploy.sh <client>` does this. It builds, starts, health-checks and rolls back, and it supports `--rollback`.
- **`APP_IMAGE`**: the image run by `app`, `worker`, `worker-heavy`, `cron` and `setup`. It has no default, so earlier images stay available for rollback. `docker/deploy.sh` sets it.
- **`x-logging` (`&logging`)**: applied to every service with `logging: *logging`. It uses the `json-file` driver by default, overridable with `CONTAINER_LOG_DRIVER` (for Podman). It caps logs at 10m × 5 files.
- **`x-hardening` (`&hardening`)**: shared by `app`, `worker`, `worker-heavy`, `cron` and `setup`. It sets `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges`, and a 64m `/tmp` tmpfs that is `noexec,nosuid`.
- **`x-data-hardening` (`&data-hardening`)**: shared by `database`, `mongo-rs-init`, `cache`, `limits`, `queue` and `restore-drill-db`. It drops all capabilities and adds back CHOWN, SETUID, SETGID, DAC_OVERRIDE and FOWNER. It does not set `read_only`.
- **`x-monitoring-hardening`**: drops all capabilities and sets `no-new-privileges` for the `monitoring` profile services. Those are Prometheus, Alertmanager and node_exporter.
- **Profiles**:
  - `monitoring` has no host ports. Alertmanager routing comes from the `ALERT_*` variables.
  - `logs` runs Loki and Alloy. It requires `monitoring`.
  - `backup` runs the `backup` service. It stays dormant while `BACKUP_REPOSITORY` is empty.
  - `restore-drill` runs a throwaway restore check.
  - `bundled` starts the backing stores.
- **`x-backup-env` (`&backup-env`)**: shared environment for the backup service. It covers the repository, schedule, retention (hourly 24, daily 7, weekly 4, monthly 6), check schedule, Mongo backup user, and the media bucket settings, which default to the bundled `media` service.
- **`x-app-env` (`&app-env`)**: the application environment, with `NODE_ENV: production` and service hostnames defaulted so a client env file can override them. The visible content cuts off partway through it.

## Relationships

- **`compose.yaml`**: supplies the shared service names, the `app` build, and the identical image pins. This file layers production settings on top of it.
- **`compose.override.yaml`**: the development stack, with bind mounts, hot reload, and the full observability and analytics profiles. Docker Compose auto-loads it only when no `-f` flag is given. Naming both files explicitly with `-f` prevents that, so development settings never reach a server.
- **`compose.backup-server.yaml`**: this file does not describe it. Its relationship is not visible here.

## Notes

- Secrets are files, and each service gets only its own. The client's `.env` and `secrets/` live in `clients/<name>/`, never in the image.
- `scenarios/apply.ts` refuses `NODE_ENV=production`, so a production database starts empty.
- Telemetry goes out over OTLP to a collector that is deliberately not defined in this file.
- The app containers' `/tmp` tmpfs is `noexec`, but the named volumes (`storage`, `quarantine`) are not.
- The backup service has its own credentials and a MongoDB `backup` role that can only read. The media bucket is read-only to it, and it has no Docker socket.
- Further detail is in `docs/operate/ways-to-deploy/docker-server.md`, `docs/operate/first-deploy.md` and `docs/operate/backups.md`.
