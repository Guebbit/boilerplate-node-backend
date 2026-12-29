---
source: compose.production.yaml
source_sha256: ebd4a774b66862b6890e85b2fd267dfa7e9de62b080bb7215b28c6dcb445f9d9
context_sha256: d341b98eb842fbb82f028e63fe7e9c05d2879d333729eb19aeb055c7e5a1fd60
generated_at: 2026-12-29T05:49:19.551220+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.production.yaml

## Purpose
The production Docker Compose stack for the API. It is the deployment counterpart to `compose.override.yaml` (the development stack). It runs the image built by the `runtime` stage of `docker/Dockerfile`, mounts no source, exposes no database port to the host, and starts only the app's services (plus their stores under the `bundled` profile). Everything else is opt-in through profiles. One stack serves one client.

## Key elements
- **Layering:** always run with both files, `-f compose.yaml -f compose.production.yaml`. `compose.yaml` holds the shared parts: service names, how `app` is built, and identical image pins.
- **`APP_IMAGE`:** names the image run by `app`, `worker`, `worker-heavy`, `cron` and `setup`. It has no default, so there is always a previous image to roll back to. `docker/deploy.sh` sets it.
- **`setup` service:** runs `deploy:setup` (indexes, access bootstrap, media bucket). It never runs the demo seeder, because `scenarios/apply.ts` refuses `NODE_ENV=production`.
- **`x-logging` (`&logging`):** merged into every service with `logging: *logging`. The driver comes from `CONTAINER_LOG_DRIVER` (default `json-file`). Limits are 10m × 5 files, so each container is bounded at 50 MB.
- **`x-hardening` (`&hardening`):** used by `app`, `worker`, `worker-heavy`, `cron` and `setup`. It sets `read_only`, `cap_drop: [ALL]`, `no-new-privileges`, and a 64m `/tmp` tmpfs with `noexec,nosuid`.
- **`x-data-hardening` (`&data-hardening`):** used by `database`, `mongo-rs-init`, `cache`, `limits`, `queue` and `restore-drill-db`. It drops all capabilities and adds back `CHOWN`, `SETUID`, `SETGID`, `DAC_OVERRIDE` and `FOWNER`. It does not set `read_only`.
- **`x-monitoring-hardening`:** drops all capabilities and sets `no-new-privileges`.
- **`x-backup-env` (`&backup-env`):** shared environment for the backup service, with `BACKUP_*` variables such as `BACKUP_REPOSITORY`, `BACKUP_SCHEDULE` and `BACKUP_DATABASE`. The anchor is cut off in the visible part of the file.
- **Profiles (from the file's comments):**
  - `bundled`: the backing stores.
  - `monitoring`: Prometheus, Alertmanager and node_exporter.
  - `logs`: Loki and Alloy. Requires `monitoring`.
  - `faro`: `alloy-faro`, the browser telemetry receiver. Requires `logs`.
  - `backup`: the `backup` service.
  - `restore-drill`: restores the latest snapshot into a throwaway Mongo and compares counts.

## Relationships
- **`compose.override.yaml`:** the development stack, with bind mounts, hot reload, and the full observability set and Umami analytics. An explicit `-f` list disables its auto-load, so it never applies to production.
- **`INSTALL.md`:** neighbor in the dependency graph. No direct interaction is visible in the shown content.
- **`compose.backup-server.yaml`:** neighbor in the dependency graph. The visible content only covers this file's own `backup` profile, so it shows no interaction between the two.
- **Other files named in the comments:**
  - `compose.yaml`: shared base.
  - `docker/deploy.sh`: build, start, health check, and `--rollback`.
  - `docker/Dockerfile`: the `runtime` stage.
  - `docker/mongo-init.js`: defines the `backup` role.
  - `docker/proxy/faro.nginx.conf`: proxy snippet that rate-limits Faro posts.
  - `clients/<name>/.env` and `clients/<name>/secrets/`: per-client config and secrets.
  - `docs/operate/*`: runbooks.

## Notes
- A bare `docker compose up` would load `compose.override.yaml`, so always name both files. `docker/deploy.sh` does this.
- `COMPOSE_PROJECT_NAME` is the client's name. It namespaces containers, networks and volumes, and selects that client's config. Secrets are files, and each service gets only its own.
- Telemetry is exported over OTLP to a collector that is deliberately not defined in this file. A note at the bottom of the file covers it, but that part is beyond the visible content.
- Monitoring services publish no host ports, because Prometheus and Alertmanager have web UIs with no login. Only `alloy-faro` publishes a port, on loopback (`127.0.0.1:${ALLOY_FARO_PORT}`).
- With no alert receiver configured through the `ALERT_*` variables, every alert goes to `null`, which notifies no one.
- The `backup` service stays dormant (idle but healthy) while `BACKUP_REPOSITORY` is empty.
- Named volumes (`storage`, `quarantine`) are not `noexec`.
- `ALLOY_FARO_ALLOWED_ORIGINS` is deliberately not marked `:?`, because that would break stacks that don't use the `faro` profile. Left empty, it refuses every browser post.
