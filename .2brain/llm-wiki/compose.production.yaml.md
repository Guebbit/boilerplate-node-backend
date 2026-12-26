---
source: compose.production.yaml
source_sha256: cde7e6527f0d17d55123100ffb8969cf8cbd045b1b3381f9f714a82f9ccb8eb2
context_sha256: 62371ec07fd3e8b977f07dcd86fd8be5fd7e6d97e41d721c98b678478885fd44
generated_at: 2026-12-24T23:22:47.297434+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.production.yaml

## Purpose
The production Docker Compose overlay for the API. It is layered over the shared `compose.yaml` and runs the image built by the `runtime` stage of `docker/Dockerfile`. It mounts no source and publishes no database port. It runs only the services the app cannot run without, and its `setup` service runs `deploy:setup` (indexes, access bootstrap, media bucket) and never the demo seeder. It is the production counterpart to `compose.override.yaml`, which is the development stack.

## Key elements
The visible part of the file defines reusable YAML anchors that services merge in:
- `x-logging` (`logging: *logging`): applied to every service. It uses the `json-file` driver by default, overridable with `CONTAINER_LOG_DRIVER`. It sets `max-size: 10m` and `max-file: 5`, which bounds each container at about 50 MB.
- `x-hardening` (`<<: *hardening`): for `app`, `worker`, `worker-heavy`, `cron` and `setup`, which all run the same image. It sets `read_only: true`, drops all capabilities and sets `no-new-privileges`. It also mounts a `/tmp` tmpfs (64m, `noexec`, `nosuid`) for upload staging.
- `x-data-hardening`: for `database`, `mongo-rs-init`, `cache` and `queue`. It drops all capabilities, then adds back `CHOWN`, `SETUID`, `SETGID`, `DAC_OVERRIDE` and `FOWNER`, and sets `no-new-privileges`. It does not set `read_only`, because the official entrypoints need a writable root.
- `x-monitoring-hardening`: drops all capabilities and sets `no-new-privileges`. It is used by the monitoring services.
- `x-backup-env`: backup environment variables with defaults, including `BACKUP_REPOSITORY`, `BACKUP_SCHEDULE` (default `0 * * * *`) and the `BACKUP_KEEP_*` retention settings.

The header comments also describe these opt-in compose profiles:
- `monitoring`: Prometheus, Alertmanager and node_exporter. It publishes no host ports, and Prometheus scrapes using the `metrics_token` secret.
- `logs`: Loki and Alloy. It requires `monitoring`.
- `faro`: `alloy-faro`, the browser telemetry receiver, bound to `127.0.0.1:${ALLOY_FARO_PORT}`. It requires `logs`.
- `backup`: a dormant `backup` service that idles while `BACKUP_REPOSITORY` is empty. It uses MongoDB's `backup` role and runs in its own container.
- `restore-drill`: restores the latest snapshot into a throwaway Mongo and compares counts.

## Relationships
- `docs/understand/defences/infrastructure.md` is the related documentation page. This file implements the container-level defences (log limits, read-only roots, dropped capabilities, `no-new-privileges`) that this file's comments describe as following the CIS Docker Benchmark.

## Notes
- Always run it with both `compose.yaml` and this file: `-f compose.yaml -f compose.production.yaml`. An explicit `-f` stops `compose.override.yaml` from auto-loading. `docker/deploy.sh` always names both.
- `APP_IMAGE` has no default, so a mutable `latest` tag can't overwrite the image you would roll back to. `docker/deploy.sh` sets it and supports `--rollback`.
- One stack serves one client. `COMPOSE_PROJECT_NAME` is the client name and namespaces containers, networks and volumes. The client's `.env` and `secrets/` live in `clients/<name>/`, never in the image. Each service gets only its own secret files.
- `scenarios/apply.ts` refuses `NODE_ENV=production`, so a production database starts empty.
- Telemetry is exported over OTLP to a collector that is deliberately not defined in this file.
- Profiles are enabled through `COMPOSE_PROFILES`, for example `bundled,monitoring,logs,faro`.
- Podman runs production too. In that case, set `CONTAINER_LOG_DRIVER=k8s-file`.
- The `/tmp` tmpfs is `noexec`, but the named volumes (`storage`, `quarantine`) are not.
- The `backup` service's database login uses the `backup` role defined in `docker/mongo-init.js`.
- The `faro` profile is reached through the proxy snippet `docker/proxy/faro.nginx.conf`, which adds a per-address limit.
