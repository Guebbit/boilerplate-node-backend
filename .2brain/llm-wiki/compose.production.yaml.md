---
source: compose.production.yaml
source_sha256: 9d3a4488f0acbd098c5bc96f2920cabd3ee1feb65ff1e8c377de8697e58882ab
context_sha256: 060c2076106073a702e9830d4c6076cdc8f32435da55d89e29ba39959b7e708c
generated_at: 2026-12-14T09:34:47.288275+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.production.yaml

## Purpose
The production Docker Compose stack for the API. It is layered on top of `compose.yaml` and replaces the development override (`compose.override.yaml`). It runs a pinned prebuilt image, mounts no source, publishes no database ports, and brings up only the services the application needs. Optional features such as monitoring, logs, browser telemetry and backups sit behind Compose profiles. One stack serves one client.

## Key elements
- **Invocation**: must always run with both files (`-f compose.yaml -f compose.production.yaml`). An explicit `-f` stops `compose.override.yaml` from auto-loading. `docker/deploy.sh <client>` does this, including build, health check and rollback.
- **`APP_IMAGE`**: names the image that `app`, `cron` and `setup` run. It has no default, so there is always a previous tagged image to roll back to.
- **`setup` service**: runs `deploy:setup` (indexes, access bootstrap, media bucket). It never runs the demo seeder, because `scenarios/apply.ts` refuses `NODE_ENV=production`.
- **`x-logging`** (`&logging`): applied to every service via `logging: *logging`. Uses `json-file` by default (overridable with `CONTAINER_LOG_DRIVER`), 10 MB × 5 files per container.
- **`x-hardening`** (`&hardening`): shared by `app`, `worker`, `worker-heavy`, `cron` and `setup`. Sets `read_only`, `cap_drop: ALL`, `no-new-privileges`, and a 64 MB `noexec,nosuid` tmpfs at `/tmp` for upload staging.
- **`x-data-hardening`** (`&data-hardening`): used by `database`, `mongo-rs-init`, `cache` and `queue`. Drops all capabilities, then adds back CHOWN, SETUID, SETGID, DAC_OVERRIDE and FOWNER. It is not `read_only`.
- **`x-monitoring-hardening`**: drops all capabilities and sets no-new-privileges for the monitoring services.
- **Profiles (all off by default)**:
  - `monitoring`: Prometheus, Alertmanager and node_exporter. No Grafana.
  - `logs`: Loki and Alloy. Requires `monitoring`.
  - `faro`: `alloy-faro`, the browser telemetry receiver. Requires `logs`, and is published on `127.0.0.1:${ALLOY_FARO_PORT}`.
  - `backup`: the `backup` service, which stays dormant while `BACKUP_REPOSITORY` is empty.
  - `restore-drill`: restores the latest snapshot into a throwaway Mongo and compares counts.
- **`x-backup-env`** (`&backup-env`): shared `BACKUP_*` environment (repository, schedule, retention, and so on) with defaults.

## Relationships
- **`compose.yaml`**: the shared base file. It holds service names, how `app` is built and the identical image pins. This file layers production settings on top of it.
- **`compose.backup-server.yaml`**: a neighbor in the graph. Its contents are not visible here, so no interaction is described.
- **`docker/observability/alertmanager.config.template.yaml`**: Alertmanager renders its routing from this template using the `ALERT_*` variables in the client's `.env`. With none set, alerts go to `null`.
- **`docker/observability/loki.app.rules.yaml`**: loaded by Loki's ruler. It warns when the backend logs more than a handful of error lines in 15 minutes.
- **`docker/observability/loki.faro.rules.yaml`**: a neighbor in the graph. This section of the file does not describe it, so no interaction is stated.
- **`github/workflows/dependency-drill.yml`, `github/workflows/image-scan.yml`, `github/workflows/outside-scan.yml`**: neighbors in the graph. The visible part of this file does not describe how they interact with it.

## Notes
- The file's comments also reference `docker/deploy.sh`, `docker/Dockerfile` (the `runtime` stage), `docker/mongo-init.js` (the `backup` role), `docker/proxy/faro.nginx.conf` and `docs/operate/*`.
- Telemetry is exported over OTLP to a collector that is deliberately not defined in this file.
- Each client's `.env` and `secrets/` live in `clients/<name>/`, never in the image. Secrets are files, and each service gets only its own. `COMPOSE_PROJECT_NAME` is the client name and namespaces containers, networks and volumes.
- The `monitoring` profile has no host ports because Prometheus and Alertmanager have no login. Prometheus scrapes using the same `metrics_token` secret the app reads, so there is one credential to rotate.
- Alloy tails container log files from `CONTAINER_LOGS_PATH`. It can read every container on the host. Podman needs a different path and `CONTAINER_LOG_DRIVER=k8s-file`.
- `ALLOY_AUDIT_FORWARD_CONFIG` forwards audit lines off the host. When unset, `/dev/null` is mounted and nothing leaves.
- `ALLOY_FARO_ALLOWED_ORIGINS` is left empty by default, which refuses every browser post. It deliberately has no `:?`, since that would break stacks that don't use the profile.
- Named volumes (`storage`, `quarantine`) are not `noexec`. The repo stays provider-neutral rather than using driver-specific mount options.
