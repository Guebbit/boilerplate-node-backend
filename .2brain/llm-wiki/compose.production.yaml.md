---
source: compose.production.yaml
source_sha256: f6cc8f01c6bd8d927c7ccff66872322dcbfd432afb0f0addbbdf2f934b2bbd4c
context_sha256: 514a2f4dfaa6c56fdc905279a7691b573bd653258281879d139c867f7ff5d67b
generated_at: 2026-12-24T23:12:28.990096+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.production.yaml

## Purpose
The production Docker Compose stack for the API. It is layered on top of the shared `compose.yaml` and is the deployment counterpart to the development-oriented `compose.override.yaml`. It runs the image built by the `runtime` stage of `docker/Dockerfile` and mounts no source. It exposes no database port to the host. It starts only the four services the application needs. One stack serves one client, selected by `COMPOSE_PROJECT_NAME`, with config and secrets in `clients/<name>/`.

## Key elements
- **Invocation contract**: always run with both files (`-f compose.yaml -f compose.production.yaml`). An explicit `-f` stops `compose.override.yaml` from auto-loading. `docker/deploy.sh <client>` does this, and also handles health checks and `--rollback`.
- **`APP_IMAGE`**: names the image that `app`, `cron` and `setup` run. It has no default, so there is always a tagged image to roll back to. `deploy.sh` sets it.
- **`setup` service**: a one-shot that runs `deploy:setup` (indexes and the media bucket). It never runs the demo seeder, because `scenarios/apply.ts` refuses `NODE_ENV=production`.
- **`x-logging`** (`&logging`): applied to every service as `logging: *logging`. Uses the `CONTAINER_LOG_DRIVER` driver (default `json-file`), with 10m × 5 files per container.
- **`x-hardening`** (`&hardening`): shared by `app`, `worker`, `worker-heavy`, `cron` and `setup`. It sets `read_only`, `cap_drop: [ALL]`, `no-new-privileges`, and a 64m `noexec,nosuid` tmpfs at `/tmp` for upload staging.
- **`x-data-hardening`** (`&data-hardening`): for `database`, `mongo-rs-init`, `cache` and `queue`. It drops all capabilities and adds back CHOWN, SETUID, SETGID, DAC_OVERRIDE and FOWNER. It is not `read_only`, because the official entrypoints need a writable root.
- **`x-monitoring-hardening`** (`&monitoring-hardening`): drops all capabilities and sets no-new-privileges for the monitoring services.
- **Profiles (off by default)**:
  - `monitoring`: Prometheus, Alertmanager and node_exporter, with no published host ports.
  - `logs`: Loki and Alloy. It requires `monitoring`.
  - `backup`: the `backup` service, which stays dormant while `BACKUP_REPOSITORY` is empty.
  - `restore-drill`: a throwaway restore check.
  - Set them via `COMPOSE_PROFILES`, e.g. `bundled,monitoring,logs`.
- **`x-backup-env`** (`&backup-env`): the `BACKUP_*` environment block. It covers repository, schedule, retention (hourly 24, daily 7, weekly 4, monthly 6), check schedule and subset, heartbeat URL, the Mongo backup user, and the media bucket mirror settings.
- **`x-app-env`** (`&app-env`): the app environment, with `NODE_ENV: production`. Service hostnames are defaulted so a client env file can point them at managed services. URLs carry no passwords, which arrive as secret files.

## Relationships
- **`compose.override.yaml`**: the development stack, which this file deliberately keeps out of production by requiring explicit `-f`.
- **`compose.backup-server.yaml`**: a related compose file for the backup side. The visible content doesn't show how the two interact.
- **`docs/operate/first-deploy.md`**: referenced for the secrets and bundled-versus-managed services, and for monitoring and alerts (`#monitoring-and-alerts`).
- **`docs/operate/backups.md`**: holds the backup design, knobs and runbook.
- **`docs/operate/backups-restore-drill.md`**: documents the `restore-drill` profile.
- **`docs/operate/add-monitoring-from-core.md`**: documents the monitoring setup.
- **`docs/understand/defences/infrastructure.md`** and **`docs/understand/defences/ssrf.md`**: defence docs related to this stack's hardening and network posture.
- **`github/dependabot.yml`**, **`github/workflows/dependency-drill.yml`** and **`github/workflows/image-scan.yml`**: CI and dependency tooling that relate to the image pins and built images.

## Notes
- Telemetry is exported over OTLP to a collector that is deliberately not defined in this file.
- Secrets are files. Each service gets only its own, and the client's `.env` and `secrets/` live in `clients/<name>/`, never in the image.
- The `backup` service runs in its own container because it holds the restic password, repository credentials and a database login. Its login uses MongoDB's `backup` role, which can read but not write or delete. The media bucket is read-only to it, and it has no Docker socket.
- Podman: set `CONTAINER_LOG_DRIVER=k8s-file` and point `CONTAINER_LOGS_PATH` at Podman's log path. Podman's default `journald` driver writes no file.
- Alloy can read every container's logs on the host. `ALLOY_AUDIT_FORWARD_CONFIG` selects an audit-forwarding Alloy file, and when it is unset `/dev/null` is mounted so nothing leaves the host.
- With no `ALERT_*` receiver set in the client's `.env`, Alertmanager routes every alert to `null`, which notifies no one.
- Comments cite CIS Docker Benchmark controls (2.12, 5.x, 5.3, 5.12, 5.25).
