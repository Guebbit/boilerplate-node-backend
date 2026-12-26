---
source: compose.override.yaml
source_sha256: 30a26e0243fa4689956d146dab65093dc90bfc7996d4570627d7ce625e0d0dfb
context_sha256: 6507c47f84c3eeed20e9415b9356b452b470da25d6563cfcd5f93d33c1298dac
generated_at: 2026-12-24T23:22:29.742857+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.override.yaml

## Purpose
Development override for the base `compose.yaml`. Compose merges it automatically on top of the base file. It configures the `app` (API) service for local development: dev build target, bind-mounted source with hot reload, a bootstrap/seed command, a dev environment, dependency ordering, and a liveness healthcheck. It also sets container log storage so Alloy can read logs.

## Key elements
- **`x-logging` / `&container-logging`**: Log driver anchor, `${CONTAINER_LOG_DRIVER:-json-file}`. Every service needs it because Alloy tails log files. Podman's default `journald` driver writes no files, so Loki would stay empty with no error. `k8s-file` is the file-based podman alternative, in the CRI format that `alloy.logs.config.alloy` parses.
- **`x-media-env` / `&media-env`**: Fixed development S3 settings (`NODE_MEDIA_DRIVER=s3`, endpoint `http://media:3900`, bucket `media`, hard-coded dev access key and secret). They are shared by the app and the three other services that handle images. The `media` service creates the bucket and key on first start (`--default-bucket`).
- **`services.app`**:
  - `build.target: dev`. `context` and `dockerfile` live in `compose.yaml`.
  - `restart: 'on-failure:5'`, so a boot refusal ends as `Exited (1)` instead of looping silently.
  - No published port. The `edge` service takes the API's port and forwards to `app`, so `/api` and `/images/*` share one address.
  - `environment`:
    - Sets `NODE_ENV=development` and merges `*media-env`.
    - `NODE_TRUST_PROXY_HOPS=1`, because one proxy hop (`edge`) sits in front.
    - Redis URLs: `NODE_REDIS_URL` points to `cache`, and `NODE_RATE_LIMIT_REDIS_URL` points to `limits`.
    - `NODE_RABBITMQ_URL` points to `queue`.
    - Rate limits `NODE_RATE_LIMIT_MAX` (100), `NODE_AUTH_RATE_LIMIT_MAX` (10) and `NODE_AUTH_RATE_LIMIT_ADDRESS_MAX` (30). All three can be overridden from the shell.
    - Observability: `OTEL_EXPORTER_OTLP_ENDPOINT` (empty by default), `NODE_SERVICE_NAME`, and the host-facing `NODE_LOKI_HOST`, `NODE_UMAMI_HOST` and `NODE_FARO_COLLECTOR_URL`.
    - Analytics: `NODE_ANALYTICS_PROVIDER` (default `none`), `NODE_UMAMI_INGEST_HOST` (`http://umami:3000`) and `NODE_UMAMI_WEBSITE_ID`.
  - `volumes`: `.:/app:Z` bind mount, plus an anonymous `/app/node_modules` volume. `docker/ensure-deps.sh` re-runs `npm ci` when the lockfile changes.
  - `command`: `ensure-deps.sh`, then `npm run db:bootstrap`, then `npm run dev:docker`. `db:bootstrap` runs the index sync, the media bucket sync and the seeder.
  - `depends_on`: `database` and `media` (both `service_healthy`), and `cache`, `limits` and `queue` (`service_started`).
  - `healthcheck`: A `node -e` fetch of `/livez` on `${NODE_PORT:-3000}`. The interval is 2m, the timeout 5s, retries 3 and the start period 30s.
- Further services follow in the file. An external scheduler service is visible at the end of the excerpt.

## Relationships
- **`compose.yaml`**: The base file that this one overrides and merges with. Build `context` and `dockerfile` are defined there. The services referenced here (`database`, `media`, `cache`, `limits`, `queue`, `edge`, `umami`) are also run as services in this stack.
- **`docker/observability/grafana.datasources.yaml`**: Grafana datasource configuration for the observability stack. The Loki, Umami and Faro endpoints in this file's environment relate to that stack.
- **`docs/understand/defences/infrastructure.md`**: Documentation neighbor. The file itself says nothing about it.

## Notes
- The seeder skips a database that already holds data. After a crash mid-seed, the next boot wipes and rebuilds. `scenario:apply:reset` rebuilds on purpose, and the seeder refuses to run under `NODE_ENV=production`.
- Do not redeclare the Mongo connection here. It comes from `.env`, and an entry in this block would shadow `.env` and block an external URI.
- The healthcheck uses Node's `fetch` because the alpine image has no `curl`.
- Raise the rate limits only for local E2E runs, from the shell, and never in a deployed environment.
- `NODE_UMAMI_HOST` is browser-facing (`localhost`), while `NODE_UMAMI_INGEST_HOST` is dialled from inside the compose network (service name).
- Changes to `.env` variables require a rebuild to take effect.
