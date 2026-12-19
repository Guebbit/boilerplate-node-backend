---
source: compose.production.yaml
source_sha256: 971c42d96bcc8b664c688ce4f2ee97f9f73d86e6493bfefa200185b3ae364f29
context_sha256: 060c2076106073a702e9830d4c6076cdc8f32435da55d89e29ba39959b7e708c
generated_at: 2026-12-19T05:55:39.694389+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.production.yaml

## Purpose

The production Docker Compose stack for the API. It is layered on top of `compose.yaml` (the shared definitions). It replaces the development stack, `compose.override.yaml`, which is not loaded in production. It runs the image built by the `runtime` stage of `docker/Dockerfile`, mounts no source, publishes no database port, and starts only the services the app needs. Its `setup` service runs `deploy:setup` (indexes, access bootstrap, media bucket) and never the demo seeder, so a production database starts empty. Telemetry goes out over OTLP to a collector that this file deliberately does not define.

## Key elements

- **Usage contract**: always run with both files, `-f compose.yaml -f compose.production.yaml`. An explicit `-f` disables the auto-load of `compose.override.yaml`. `docker/deploy.sh <client>` does this, and also supports `--rollback`.
- **`APP_IMAGE`**: names the image that `app`, `cron` and `setup` run. It has no default, so builds are not overwritten under a `latest` tag. `deploy.sh` sets it.
- **One stack per client**: `COMPOSE_PROJECT_NAME` is the client's name. It namespaces containers, networks and volumes and selects the config in `clients/<name>/` (`.env` and `secrets/`). Secrets are files, and each service gets only its own.
- **`x-logging` (`&logging`)**: applied to every service with `logging: *logging`. The driver is `${CONTAINER_LOG_DRIVER:-json-file}`, with `max-size: 10m` and `max-file: '5'`, so each container is capped at about 50 MB.
- **`x-hardening` (`&hardening`)**: for `app`, `worker`, `worker-heavy`, `cron` and `setup`. It sets `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges`, and a 64 MB `noexec,nosuid` tmpfs at `/tmp` for upload staging.
- **`x-data-hardening` (`&data-hardening`)**: for `database`, `mongo-rs-init`, `cache` and `queue`. It drops all capabilities and adds back CHOWN, SETUID, SETGID, DAC_OVERRIDE and FOWNER. It does not set `read_only`.
- **`x-monitoring-hardening`**: drops all capabilities and sets `no-new-privileges` for the monitoring services.
- **Profile `monitoring`**: Prometheus, Alertmanager and node_exporter. It publishes no host ports. Prometheus scrapes with the same `metrics_token` secret the app uses. Alertmanager routes alerts using the `ALERT_*` variables, and with none set everything goes to `null`. There is no Grafana.
- **Profile `logs`**: Loki and Alloy. Alloy tails container logs under `CONTAINER_LOGS_PATH`. `ALLOY_AUDIT_FORWARD_CONFIG` optionally forwards audit lines off the host, and when unset `/dev/null` is mounted. Loki's ruler loads `loki.app.rules.yaml`. This profile requires `monitoring`.
- **Profile `faro`**: `alloy-faro` receives browser telemetry from the Grafana Faro SDK, for logs only. It binds `127.0.0.1:${ALLOY_FARO_PORT}`, and `ALLOY_FARO_ALLOWED_ORIGINS` sets the allowed origins (empty allows none). It strips query strings, fragments and token paths. This profile requires `logs`.
- **Profile `backup`**: a dedicated `backup` service, dormant while `BACKUP_REPOSITORY` is empty. It uses MongoDB's read-only `backup` role and has no Docker socket. A `restore-drill` profile restores the latest snapshot into a throwaway Mongo and compares counts. The `x-backup-env` anchor holds the `BACKUP_*` settings, such as schedule, retention and prune.

## Relationships

- **`compose.yaml`**: supplies the shared service names, the `app` build and the common image pins. This file is always layered over it.
- **`compose.backup-server.yaml`**: a neighbor in the graph. The visible part of this file does not show how the two interact.
- **`docker/observability/alertmanager.config.template.yaml`**: the template behind the `ALERT_*`-driven Alertmanager routing in the `monitoring` profile.
- **`docker/observability/loki.app.rules.yaml`**: loaded by Loki's ruler in the `logs` profile. It warns when the backend logs more than a handful of error lines in 15 minutes.
- **`docker/observability/loki.faro.rules.yaml`**: a Loki rules file in the same observability set. The visible part of this file does not show how it is wired in.
- **`github/workflows/dependency-drill.yml`, `image-scan.yml`, `outside-scan.yml`**: CI workflows linked to this file in the dependency graph. The visible part of this file does not show how they use it.

## Notes

- A bare `docker compose up` on a server would auto-load `compose.override.yaml`. That is why `docker/deploy.sh` always names both files.
- The data images start as root and `chown` their data directories, so they cannot be `read_only`. This is why `x-data-hardening` is a separate block from `x-hardening`.
- Named volumes (`storage`, `quarantine`) are mounted `exec` by default. Only the `/tmp` tmpfs is `noexec`.
- Profiles depend on each other: `faro` needs `logs`, and `logs` needs `monitoring`. A stack with `logs` but without `monitoring` is refused.
- Podman needs `CONTAINER_LOG_DRIVER=k8s-file` and its own `CONTAINER_LOGS_PATH`.
- Setup and operations detail is in `docs/operate/` (`first-deploy.md`, `first-deploy-monitoring.md`, `backups.md`, `docs/operate/ways-to-deploy/docker-server.md`).
