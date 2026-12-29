---
source: compose.override.yaml
source_sha256: 8317ab3f70053aa41b8ca2394cf629a05a8713fe4f894c51420320d5a08f303f
context_sha256: c2e8181e51e77d0eaed19a0889242155fe1d6e408648a47c0f43d54f3f6fba3f
generated_at: 2026-12-29T05:49:07.317161+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.override.yaml

## Purpose
Development-time Compose override layered on the base `compose.yaml`. It defines the `app` service in a dev configuration: dev build target, bind-mounted source with hot reload, seeded data, development-only credentials, and observability and analytics wiring. It also sets a shared log driver so Alloy can tail container logs under both Docker and podman.

## Key elements
- **`x-logging` / `&container-logging`**: log driver is `${CONTAINER_LOG_DRIVER:-json-file}`. podman's default `journald` writes no files, so Alloy would tail nothing and Loki would stay empty with no error. `k8s-file` writes the CRI format that `alloy.logs.config.alloy` parses. Every service must use the anchor, because Alloy scrapes the whole directory.
- **`x-media-env` / `&media-env`**: S3 media settings (`NODE_MEDIA_DRIVER=s3`, endpoint `http://media:3900`, bucket `media`, fixed dev access key and secret). It is shared by the app and the three services that digest, thumbnail and sweep images. The `media` container creates the bucket and key on first start (`--default-bucket`).
- **`app` service**:
  - Builds the `dev` target of the shared Dockerfile. `context` and `dockerfile` live in `compose.yaml`.
  - `restart: 'on-failure:5'`, so a boot refusal ends as `Exited (1)` instead of looping silently.
  - Publishes no port. The `edge` service takes the API's port and forwards to `app`, so `/api` and `/images/*` share one address.
  - Environment:
    - `NODE_ENV=development`, plus the merged media env.
    - `NODE_TRUST_PROXY_HOPS=1` for the single `edge` hop.
    - `NODE_REDIS_URL` points to `cache`, `NODE_RATE_LIMIT_REDIS_URL` to `limits`, and `NODE_RABBITMQ_URL` to `queue`.
    - Rate limits `NODE_RATE_LIMIT_MAX` (100), `NODE_AUTH_RATE_LIMIT_MAX` (10) and `NODE_AUTH_RATE_LIMIT_ADDRESS_MAX` (30) can be overridden from the shell.
    - Observability: `OTEL_EXPORTER_OTLP_ENDPOINT` (empty by default), `NODE_SERVICE_NAME`, and the host-facing `NODE_LOKI_HOST`, `NODE_UMAMI_HOST` and `NODE_FARO_COLLECTOR_URL`. These feed `GET /observability/health`.
    - Analytics: `NODE_ANALYTICS_PROVIDER` (default `none`), `NODE_UMAMI_INGEST_HOST` (`http://umami:3000`, a service name) and `NODE_UMAMI_WEBSITE_ID`.
  - Volumes: bind mount `.:/app:Z` for hot reload, and an anonymous `/app/node_modules`.
  - Command: `ensure-deps.sh`, then `npm run db:bootstrap`, then `npm run dev:docker`.
  - `depends_on`: `database` and `media` (both `service_healthy`), and `cache`, `limits` and `queue` (`service_started`).
  - Healthcheck: a `node -e` fetch of `/livez` on `${NODE_PORT:-3000}`, every 2m with a 5s timeout, 3 retries and a 30s start period.

## Relationships
- Overrides and extends the base `compose.yaml`, which supplies the `build` context and `dockerfile`. `.env` supplies the Mongo connection (`NODE_MONGODB_HOST` or `NODE_DB_URI`).
- `compose.production.yaml` is the production counterpart. A comment says production keeps its own restart policy.
- Depends on services named in this file: `database`, `media`, `cache`, `limits`, `queue`, `edge`, `umami`, plus the Loki and Alloy observability containers.
- `alloy.logs.config.alloy` parses the CRI log format that the logging driver produces.
- `README.md` and `shared/contracts/asyncapi.workers.yaml` have no visible interaction in the shown portion. The AsyncAPI contract may relate to the worker services (digest, thumbnail, sweep) and the `queue` service, but that is not stated.

## Notes
- Do not redeclare the Mongo URI in the `app` environment. An entry there shadows `.env` and blocks setting an external URI.
- Changes to `.env` need a rebuild to take effect.
- The seeder skips a non-empty database and exits 0. After a seed that died halfway, the next boot wipes and rebuilds. It refuses to run when `NODE_ENV=production`.
- The healthcheck uses Node's built-in `fetch` because the alpine image has no `curl`. The `curl` form kept the container `unhealthy` while the API answered 200.
- The rate-limit overrides are for live E2E runs from one address. The comments say never to raise them in a deployed environment.
- The embedded credentials (Mongo, RabbitMQ `guest:guest`, S3 key) are throwaway development values.
- The `/app/node_modules` volume persists under podman-compose. `ensure-deps.sh` re-runs `npm ci` when `package-lock.json` changes.
