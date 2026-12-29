---
source: compose.override.yaml
source_sha256: 498354cb7eafc7c3c5b9fa4dea5a816eeb1e108123eb5ff45ad7ebc34ac0c92d
context_sha256: 2b3a94226ace1e3568eac4d0698fd3bed6f6bbda67f575e57968f6c4b228f4db
generated_at: 2026-12-29T05:02:16.224992+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.override.yaml

## Purpose
Development-time Compose override layered on top of `compose.yaml`. It defines the local dev stack: the `app` API container, the `cron` scheduler container, and the infrastructure they depend on (reached via hostnames such as `database`, `media`, `cache`, `limits`, `queue`, `edge`, `umami`). It targets the `dev` Dockerfile stage with a bind-mounted repo for hot reload, and uses fixed throwaway credentials. Production settings live separately in `compose.production.yaml`.

## Key elements
- **`x-logging` anchor (`&container-logging`)**: sets `driver: ${CONTAINER_LOG_DRIVER:-json-file}`. Podman's default (`journald`) writes no log files, so Alloy would tail nothing and Loki would stay silently empty. The anchor makes podman use `k8s-file` (the CRI format Alloy parses). Every service needs it, since Alloy scrapes the whole directory.
- **`x-media-env` anchor (`&media-env`)**: S3-style media settings (`NODE_MEDIA_DRIVER=s3`, endpoint `http://media:3900`, bucket `media`, fixed dev access key and secret). The `media` service creates the bucket and key on first start. Merged into `app` and `cron`.
- **`app` service**:
  - Builds the `dev` target and restarts with `on-failure:5`, so a boot refusal ends as `Exited (1)` instead of looping silently.
  - Publishes no port. The `edge` service takes the API's port and forwards to `app`.
  - Environment: `NODE_ENV=development`, `NODE_TRUST_PROXY_HOPS=1`, Redis URLs for `cache` and `limits`, RabbitMQ URL (`queue`), `NODE_RATE_LIMIT_MAX` (default 100, overridable from the shell), OpenTelemetry endpoint and service name, and the Umami and analytics provider settings.
  - Mounts `.:/app:Z` plus an anonymous `/app/node_modules` volume.
  - Command: `docker/ensure-deps.sh`, then `npm run db:bootstrap`, then `npm run dev:docker`.
  - `depends_on`: `database` and `media` must be healthy. `cache`, `limits` and `queue` only need to have started.
  - Healthcheck: a `node -e` fetch of `/livez` on `NODE_PORT` (default 3000), every 2m with a 30s start period. It uses Node rather than curl because the alpine image has no curl.
- **`cron` service**: same `dev` image as `app`, built from `docker/Dockerfile`. It runs scheduled jobs under supercronic from `docker/crontab` (the `scripts/ops/reap-*` and `sweep:*` entry points). `deploy.replicas: 1` and `on-failure:5`. It shares the media, Redis and RabbitMQ environment with `app`.

## Relationships
- **`compose.yaml`**: the base file. The `app` build comments say `context` and `dockerfile` are defined there, and this file adds only the `target`.
- **`compose.production.yaml`**: the production counterpart. A comment notes that production keeps its own restart policy.
- **`CLAUDE.md` / `README.md`**: documentation neighbors. The file itself references `docs/operate/first-deploy.md`, `docs/operate/health-checks.md` and `docs/reference/ops.md#scheduled-jobs`.
- **`shared/contracts/asyncapi.workers.yaml`**: no direct interaction is visible in the shown portion.

## Notes
- Do not redeclare the Mongo connection in `app`'s `environment`. It comes from `.env` (`NODE_MONGODB_HOST` or `NODE_DB_URI`), and an entry here would shadow it.
- `db:bootstrap` runs the index sync, the media bucket sync and the seeder. The seeder skips a database that already holds data, rebuilds one left by a half-finished seed, and refuses to run when `NODE_ENV=production`.
- This container seeds the `database` volume for any process that later reads it, including a host `npm run host -- dev`.
- `NODE_UMAMI_HOST` uses `localhost` (browser-facing). `NODE_UMAMI_INGEST_HOST` uses the service name `umami` because the API dials it from inside the compose network.
- Do not raise `NODE_RATE_LIMIT_MAX` in deployed environments. It is exposed only so live E2E runs can lift the limit from the shell.
- Changing `.env` values requires a rebuild.
- Do not add a second mount at `/app/crontab`. It would create an empty `crontab` in the host's repo root.
