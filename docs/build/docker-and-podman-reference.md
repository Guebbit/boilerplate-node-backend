---
type: reference
audience: [developer]
---

# Docker & Podman: container reference

Part of [Docker & Podman](./docker-and-podman.md): every container, grouped, and where an opt-in profile fits.

## Container reference

### App runtime

| Container | Image                                                           | Port(s)                      | Role                                                                                                              | Read next                           |
| --------- | --------------------------------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `app`     | `docker/Dockerfile` (node:26.13.1-trixie-slim + baked `mongod`) | `NODE_PORT` (default `3000`) | Runs the Express API. In dev: bind-mounted source, hot-reload. Depends on `database`, `cache`, `limits`, `queue`. | [Runtime](../understand/runtime.md) |

In production `app` also carries ceilings (`mem_limit: 1g`, `memswap_limit: 1g`, `pids_limit: 256`, a 256 MB `noexec` tmpfs at `/tmp`), set in `compose.production.yaml`. Under podman-compose `memswap_limit` is ignored; see [the compose provider](./docker-and-podman-podman.md#the-compose-provider-behind-podman-compose).

### Scheduler

| Container | Image                                                           | Port(s)                      | Role                                                                                                              | Read next                           |
| --------- | --------------------------------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `app`     | `docker/Dockerfile` (node:26.13.1-trixie-slim + baked `mongod`) | `NODE_PORT` (default `3000`) | Runs the Express API. In dev: bind-mounted source, hot-reload. Depends on `database`, `cache`, `limits`, `queue`. | [Runtime](../understand/runtime.md) |

### Core data

| Container  | Image                                          | Port(s)                                | Role                                                                                                                                                                                                                                                                 | Read next                                               |
| ---------- | ---------------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `database` | `mongo:9.0.8` (digest-pinned)                  | `27017`                                | Primary datastore. Persists in the named volume `boilerplate_mongodb_volume`; prepared (indexes) by the `app` container's own startup command, never by a host `npm run dev` — see [Which database am I looking at?](run-locally.md#which-database-am-i-looking-at). | [MongoDB & Mongoose](../understand/mongodb-mongoose.md) |
| `cache`    | `redis:8.10.3-alpine` (digest-pinned)          | `6379`                                 | Server-side response cache. Cache is intentionally ephemeral — data is lost on restart.                                                                                                                                                                              | [Redis Cache](../understand/redis-cache.md)             |
| `limits`   | `redis:8.10.3-alpine` (digest-pinned)          | `6380` (loopback)                      | Second Redis for rate-limit counters and single-use claims. `noeviction`, so a counter is never dropped under memory pressure. The `cache` evicts freely.                                                                                                            | [Redis Cache](../understand/redis-cache.md)             |
| `queue`    | `rabbitmq:4-management-alpine` (digest-pinned) | `5672` (AMQP), `15672` (management UI) | Message broker for async jobs (email, image digests). Management UI available in browser.                                                                                                                                                                            | [RabbitMQ](../understand/rabbitmq.md)                   |

### Backups (production, opt-in)

In `compose.production.yaml`, behind the `backup` and `restore-drill` profiles
(`COMPOSE_PROFILES=bundled,backup`). Built from `docker/Dockerfile.backup`, one image for all three.

| Container          | Profile         | Role                                                                                                                                                  | Read next                                          |
| ------------------ | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `backup`           | `backup`        | supercronic running the hourly dump and file backup into restic, and the weekly prune and check. Dormant while `BACKUP_REPOSITORY` is empty. No ports | [Backups](../operate/backups.md)                   |
| `restore-drill-db` | `restore-drill` | A throwaway Mongo on a tmpfs, no auth, no published port: where the drill restores to                                                                 | [Backups](../operate/backups.md#the-restore-drill) |
| `restore-drill`    | `restore-drill` | A one-shot: restore the latest snapshot into `restore-drill-db`, compare counts, check the repository, print how long it took                         | [Backups](../operate/backups.md#the-restore-drill) |

The second machine has its own file, `compose.backup-server.yaml` (run from its own directory, on
another host): `init` (a one-shot that creates the repositories folder), `rest` (`rclone serve restic
--append-only`, the one published port) and `maintenance` (weekly `forget --prune` and `check`). See
[Backup server](../operate/backup-server.md).

All of them run read-only, with every capability dropped, as uid 1000.

### Analytics and docs (opt-in)

Behind the `analytics` profile: `umami` (self-hosted product analytics, see [Product Analytics](../understand/analytics.md)), its `umami-db` Postgres and a one-shot `umami-init`. Behind the `docs` profile: `docs`, the VitePress site on Nginx (`DOCS_PORT`, default `3090`).

### Integrations (opt-in)

One of three groups behind a compose **profile** in `compose.override.yaml`: `analytics`,
`docs` and `integrations`. A plain `up` starts none of them, and `npm run compose:up:full` starts the
first two. This one is started on its own:

```bash
npm run compose -- --profile integrations up -d
```

| Container | Image             | Port(s)                                                  | Role                                                                                          | Read next                                                      |
| --------- | ----------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `mailpit` | `axllent/mailpit` | `MAILPIT_SMTP_PORT` (`1025`), `MAILPIT_UI_PORT` (`8025`) | Local SMTP sink with a web inbox, for local development. Loopback only, in-memory, no volume. | [Email](../understand/email-and-rendering.md#a-readable-inbox) |

Nothing under `src/` imports it, names it, or fails when it is absent: it receives, and that is
all. It is development furniture, which is why it is gated rather than always-on.

## Service groups

| Group        | Services                               | Why they are here                                            |
| ------------ | -------------------------------------- | ------------------------------------------------------------ |
| App runtime  | `app`, `worker`, `cron`                | runs the backend, its queue consumers and its scheduled jobs |
| Core data    | `database`, `cache`, `limits`, `queue` | persistence, cache, rate-limit counters, and async jobs      |
| Integrations | `mailpit`                              | an opt-in mail sink; `--profile integrations`                |
