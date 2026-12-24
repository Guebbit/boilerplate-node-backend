---
source: compose.override.yaml
source_sha256: 7089c0b4fefe5dabb0f9341f2d6e7b34212a1e022ab4a8a1a984f24e0827f752
context_sha256: e3c0b336a80c826d9db5e2a43bfc3c3a6b04e8b93239938cb649651edb048e38
generated_at: 2026-12-24T23:12:16.526550+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.override.yaml

## Purpose
Development-time overlay for the base compose file. Compose merges it automatically, so a plain `up` gives a local stack with hot reload, development settings, demo data, and a log driver that Alloy can read under both Docker and podman. It sets up the `app` and `cron` services (and others further down the file) with the dev Dockerfile stage, local-only credentials, and container-network URLs for Redis, RabbitMQ and the media store.

## Key elements
- **`x-logging` / `container-logging` anchor**: sets `driver: ${CONTAINER_LOG_DRIVER:-json-file}`. It is applied to every service via `logging: *container-logging`. Podman's default `journald` writes no log files, so Alloy would tail nothing, and `k8s-file` writes the CRI format that `alloy.logs.config.alloy` parses.
- **`x-media-env` / `media-env` anchor**: shared `NODE_MEDIA_*` S3 settings (driver `s3`, endpoint `http://media:3900`, bucket `media`, fixed development access key and secret). The `media` service creates the bucket and key on first start (`--default-bucket`). It is merged into `app` and `cron`, and the comment says the same settings go to the other services that touch images.
- **`app` service**:
  - Builds the `dev` target and uses `restart: 'on-failure:5'`. A boot refusal then ends as `Exited (1)` instead of looping silently.
  - Publishes no port, because the `edge` service takes the API's port and forwards to `app`.
  - Environment: `NODE_ENV=development`, Redis URLs (`cache` for general use, `limits` for rate-limit counters and single-use claims), the RabbitMQ URL, `NODE_TRUST_PROXY_HOPS=1`, and `NODE_RATE_LIMIT_MAX` (default 100, overridable from the shell).
  - Telemetry and analytics settings: `OTEL_EXPORTER_OTLP_ENDPOINT` (empty by default), `NODE_SERVICE_NAME`, `NODE_ANALYTICS_PROVIDER` (default `none`), `NODE_UMAMI_HOST` (what a browser reaches), `NODE_UMAMI_INGEST_HOST` (`http://umami:3000`, dialled from inside the network) and `NODE_UMAMI_WEBSITE_ID`.
  - Volumes: a bind mount `.:/app:Z` for hot reload, plus an anonymous `/app/node_modules` volume.
  - Command: runs `docker/ensure-deps.sh`, then `npm run db:bootstrap`, then `npm run dev:docker`.
  - `depends_on`: `database` and `media` must be healthy. `cache`, `limits` and `queue` only need to have started.
  - Healthcheck: a `node -e` fetch of `/livez` on `${NODE_PORT:-3000}`, with `interval` 2m, `timeout` 5s, `retries` 3 and `start_period` 30s.
- **`cron` service**:
  - Uses the same image build (`docker/Dockerfile`, target `dev`) as `app`, with `restart: 'on-failure:5'`.
  - `deploy.replicas: 1`.
  - Runs scheduled jobs under supercronic from `docker/crontab`.
  - Environment: development mode, the media anchor, the Redis URLs and the RabbitMQ URL.

## Relationships
- **`compose.production.yaml`**: the comments say production keeps its own restart policy, and `cron` uses the same supercronic scheduler as production (the `supercronic` stage of `docker/Dockerfile`).
- **`docs/operate/add-monitoring-from-core.md`**: the log-driver comments concern Alloy and Loki, which this doc's monitoring topic covers. Only the Alloy and Loki context is visible in this file.
- **`README.md`**: no direct reference is visible in the shown portion.

## Notes
- Do not redeclare the Mongo connection in `app.environment`. An entry there shadows `.env` and makes an external URI impossible to set without editing compose.
- Changing `.env` values requires a rebuild.
- `db:bootstrap` runs the index sync, the media bucket sync and the seeder. The seeder skips a database that already holds data. It wipes and rebuilds only after a seed that died halfway, and it refuses to run when `NODE_ENV=production`.
- Raise `NODE_RATE_LIMIT_MAX` only for local E2E runs, never in a deployed environment. A single-address frontend suite otherwise hits 429s.
- The healthcheck uses Node's `fetch` because the alpine image has no `curl`.
- Do not mount the crontab a second time at `/app/crontab`. The repo bind mount already provides `/app/docker/crontab`, and a second mount would create an empty `crontab` in the host's repo root.
- The `:Z` bind-mount flag is for SELinux hosts.
- The media credentials are fixed, well-known development values and only open the throwaway `media` store.
