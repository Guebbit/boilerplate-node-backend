---
source: compose.override.yaml
source_sha256: 7089c0b4fefe5dabb0f9341f2d6e7b34212a1e022ab4a8a1a984f24e0827f752
context_sha256: bcf8c90af064673e03f0181a2584782c77932c7c9d97c631702d890fa95b2191
generated_at: 2026-12-14T06:47:10.522027+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.override.yaml

## Purpose
Development-time Compose override layered on top of `compose.yaml`. It configures the local dev stack: the `app` API container (dev build target, bind-mounted source, hot reload, seeding on boot) and the `cron` scheduler container, plus shared YAML anchors for log driver and media/S3 settings.

## Key elements
- `x-logging` (`&container-logging`): log driver from `${CONTAINER_LOG_DRIVER:-json-file}`. Applied to every service so Alloy can tail log files. Podman's default `journald` writes no files, and `k8s-file` is the CRI-format alternative.
- `x-media-env` (`&media-env`): `NODE_MEDIA_*` S3 settings. They point at the `media` service (`http://media:3900`), bucket `media`, with fixed development credentials. The bucket and key are created by `media` on first start.
- `app` service:
  - Builds the `dev` target and restarts with `on-failure:5`.
  - Publishes no port, because the `edge` service fronts it.
  - Sets `NODE_ENV=development`, merges `*media-env`, and sets `NODE_TRUST_PROXY_HOPS=1`.
  - Points to Redis at `cache` and `limits`, and to RabbitMQ at `queue`.
  - Takes `NODE_RATE_LIMIT_MAX` (default 100), OTEL, analytics provider and Umami variables from the shell.
  - Mounts `.:/app:Z` with an anonymous `/app/node_modules` volume.
  - Starts with `ensure-deps.sh`, then `npm run db:bootstrap`, then `npm run dev:docker`.
  - `depends_on` `database` and `media` (both `service_healthy`), plus `cache`, `limits` and `queue` (`service_started`).
  - Healthcheck: `node -e` fetch of `/livez` every 2m, with a 30s start period.
- `cron` service:
  - Same image as `app`, built from `docker/Dockerfile` (`dev` target).
  - Runs the scheduler (supercronic, reading `docker/crontab`), with `replicas: 1`.
  - Uses the same restart policy and the same media/Redis/RabbitMQ environment.

## Relationships
- Overrides and extends services defined in `compose.yaml`. The comments say `app`'s `context` and `dockerfile` live there.
- References services not defined in this visible portion, presumably in `compose.yaml` or later in this file: `database`, `media`, `cache`, `limits`, `queue`, `edge`, `umami`.

## Notes
- Do not redeclare the Mongo connection in `app.environment`. It comes from `.env` (`NODE_MONGODB_HOST` or `NODE_DB_URI`), and an entry here would shadow it.
- `NODE_UMAMI_HOST` is the browser-facing `localhost` address. `NODE_UMAMI_INGEST_HOST` is `http://umami:3000`, the in-network address the API dials.
- Changes to `.env` values need a rebuild to take effect.
- The healthcheck uses Node's `fetch` because the Alpine image has no `curl`.
- `db:bootstrap` seeds demo data. The seeder skips a non-empty database and refuses to run when `NODE_ENV=production`.
- Raise `NODE_RATE_LIMIT_MAX` from the shell only for E2E runs, never in a deployed environment.
- The repo root is bind-mounted at `/app`, so `docker/ensure-deps.sh` and `docker/crontab` come from the host checkout.
