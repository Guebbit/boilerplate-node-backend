---
source: compose.override.yaml
source_sha256: 30a26e0243fa4689956d146dab65093dc90bfc7996d4570627d7ce625e0d0dfb
context_sha256: 87a809d64d54a95d899c8ea3c01c503cc1e51e10210e70828b097b5e115beb2f
generated_at: 2026-12-14T09:34:26.009383+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.override.yaml

## Purpose
Development-time Compose override layered on `compose.yaml`. It configures the `app` service for local work (dev build stage, bind-mounted source, bootstrap-then-dev-server command, dev-only environment) and defines shared YAML anchors so every service logs and reaches media storage consistently. Production keeps its own policies.

## Key elements
- **`x-logging` / `&container-logging`**: sets `driver: ${CONTAINER_LOG_DRIVER:-json-file}`. Podman's default (`journald`) writes no files, so Alloy would tail nothing. `k8s-file` produces the CRI format that `alloy.logs.config.alloy` parses. Every service is expected to reference this anchor.
- **`x-media-env` / `&media-env`**: S3 settings (`NODE_MEDIA_DRIVER=s3`, endpoint `http://media:3900`, bucket `media`, fixed dev access key and secret). It is merged into the `app` service and is meant for the other services that handle images (digest, thumbnail, sweep). The `media` service creates the bucket and key on first start.
- **`app` service**:
  - `build.target: dev`; `restart: 'on-failure:5'`, so a boot refusal ends as `Exited (1)` instead of looping silently. No published port: the `edge` service takes the API's port and forwards to `app`.
  - Environment:
    - `NODE_ENV=development`.
    - `NODE_TRUST_PROXY_HOPS=1` (one proxy hop, the `edge`).
    - Redis URLs for `cache` and `limits`, and the RabbitMQ URL for `queue`.
    - Per-IP rate limits `NODE_RATE_LIMIT_MAX` (default 100), `NODE_AUTH_RATE_LIMIT_MAX` (10) and `NODE_AUTH_RATE_LIMIT_ADDRESS_MAX` (30), overridable from the shell.
    - OTel and service name: `OTEL_EXPORTER_OTLP_ENDPOINT` (empty by default) and `NODE_SERVICE_NAME`.
    - Host-facing URLs for Loki, Umami and Faro, reported by `GET /observability/health`.
    - Analytics: `NODE_ANALYTICS_PROVIDER` (default `none`), `NODE_UMAMI_INGEST_HOST=http://umami:3000` and `NODE_UMAMI_WEBSITE_ID`.
  - Volumes: `.:/app:Z` bind mount for hot reload, plus an anonymous `/app/node_modules`.
  - Command: `docker/ensure-deps.sh`, then `npm run db:bootstrap` (index sync, media bucket sync, idempotent demo seeder), then `npm run dev:docker`.
  - `depends_on`: `database` and `media` wait for `service_healthy`; `cache`, `limits` and `queue` wait for `service_started`.
  - Healthcheck: a `node -e` fetch of `/livez` (the alpine image has no curl), every 2m, with a 30s start period.

## Relationships
- Extends `compose.yaml`, which holds the `context` and `dockerfile` for the build. The `app` service here depends on `database`, `media`, `cache`, `limits` and `queue`, and the comments mention an `edge` proxy, so those services are defined in the Compose files; they are not visible in this excerpt.
- The Loki, Umami and Faro URLs and the Alloy log-driver comments describe the observability stack. The comments name Grafana as a Loki consumer, but `docker/observability/grafana.datasources.yaml` is not referenced in the visible content.

## Notes
- Do not redeclare the Mongo connection in `app.environment`. It would shadow `.env` and block setting an external `NODE_DB_URI`.
- Changing `.env` values requires a rebuild.
- Never raise the rate-limit variables in a deployed environment. A live E2E run can raise them from the shell (e.g. `NODE_RATE_LIMIT_MAX=1000 … npm run compose:restart`).
- The seeder skips a non-empty database and refuses to run when `NODE_ENV=production`. A seed that died halfway is wiped and rebuilt on the next boot.
- The S3 credentials are fixed development values for the throwaway `media` service only.
- Bind-mounting host folders requires attention to UID/GID mapping, and `:Z` is for SELinux.
