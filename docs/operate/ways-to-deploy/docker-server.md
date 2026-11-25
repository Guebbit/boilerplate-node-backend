---
type: concept
audience: [operator]
---

# Docker server

A VPS or dedicated machine with Docker or Podman, running the compose file as shipped. This is the one supported path.

```mermaid
flowchart LR
    Proxy["TLS proxy"] --> App["app"]
    App --> Mongo[("MongoDB\nreplica set of one")]
    App --> Redis[("Redis\ncache + limits")]
    App --> Queue[("RabbitMQ\nqueue")]
    Worker["worker"] --> Queue
    Worker --> Mongo
    Cron["cron"] --> Mongo
    Backup["backup"] --> Repo[("restic repository")]
```

## Why it is the supported path

| Choice                         | Why                                                         | What it costs                            |
| ------------------------------ | ----------------------------------------------------------- | ---------------------------------------- |
| `compose.production.yaml`      | Every service, hardening and healthcheck is already decided | You run the host: patches, disk, backups |
| One host, one stack            | One client per stack, one failure domain                    | No horizontal scale                      |
| Image from the `runtime` stage | The image the compose file builds and runs                  | You build or pull it yourself            |

## Why the image is shaped this way

One file, `docker/Dockerfile`, holds every image this repo builds. `runtime` is the last stage, so a build with no
`--target` gives the image that ships.

```mermaid
flowchart LR
    Dev["dev\nDebian, Chromium, baked mongod"]
    Build["build\nAlpine, type-check gate"] --> Runtime["runtime\nships: node user, no npm"]
    Cron["supercronic\nGo builder, from source"] --> Runtime
    Cron --> Dev
    Build --> DocsBuild["docs-build\nVitePress"] --> Docs["docs\nnginx"]
```

| Target        | What it is                                                                       | Who builds it                                          |
| ------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `dev`         | The development image, and the one `npm run complete` runs in                    | compose (`app`, `worker`, `cron`), CI `container-gate` |
| `runtime`     | What ships: production dependencies, the type-checked source                     | compose production, CI `boot`, `publish-image`         |
| `docs`        | The documentation site served by nginx                                           | compose profile `docs`                                 |
| `build`       | Installs everything and refuses a type error. Not built on its own               | `runtime` and `docs-build` copy from it                |
| `supercronic` | The job scheduler, compiled from the pinned release source. Not built on its own | `dev` and `runtime` copy the binary                    |

### Why `dev` is Debian and `runtime` is Alpine

`mongodb-memory-server` downloads a glibc-linked `mongod`, which cannot load on musl. The `dev` image runs the test
suite, so it is Debian. Trixie over bookworm: the library maps any Debian 12 or newer to the same `debian12` binary,
so both resolve, and trixie is newer. The `runtime` image runs no test and never starts `mongod`, so it keeps
Alpine's smaller footprint. Each image is sized for the job it does.

Node is 26 in both, the Active LTS line since 2026-10-28. `.nvmrc` says `26` and CI's setup action reads it.
`engines` still admits `>=24.15`, because the paired frontend's visual and Lighthouse jobs install inside the
Cypress image, which is Node 24 for now.

### Why it ships TypeScript and not compiled JavaScript

`runtime` runs `node --import tsx src/main.ts`, the same command as `npm start`. tsx transpiles with esbuild at boot and
does not type-check. That is why `build` type-checks, and refuses to produce an image otherwise. Lint runs in CI and
the commit hook, not in the image build.

A `tsc` emit would give a faster cold start and no transpiler in the image. It is not done, because with this tsconfig
it is a refactor and not a build flag:

- `verbatimModuleSyntax: true` conflicts with a CommonJS emit.
- An ESM emit needs a `.js` extension on every relative import. This code resolves with `moduleResolution: "bundler"`
  and writes them extensionless, across about 300 files.
- `paths` aliases (`@infrastructure/*`, `@kernel/*`, `@modules/*`, `@api/*`) are not rewritten by `tsc`, so the output
  would import package names that do not exist. That needs `tsc-alias`, a bundler, or Node subpath imports.

All three together or none. Until then this runs the code that was tested, at the cost of a second or two of boot.

### What the `dev` image does that `runtime` does not

| Line                                | Why                                                                                                                 |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `chromium`, `fonts-freefont-ttf`    | puppeteer, for invoice PDFs. Debian's name for Alpine's `ttf-freefont`, so rendered PDFs use the same fallback font |
| `libcurl4`                          | The baked `mongod` links against it and Debian slim does not ship it                                                |
| `git`                               | `local/comment-links` runs `git ls-files`. The `.git` directory itself is mounted when the gate runs                |
| `PUPPETEER_EXECUTABLE_PATH`         | puppeteer-core's own fallback is Alpine's binary path, which Debian lacks, so this image must set it                |
| `COPY . .` before `npm ci`          | `postinstall` bundles and generates from `scripts/`, `shared/` and the module contracts, which must be on disk      |
| `MONGOMS_DOWNLOAD_DIR` and the bake | The suite needs no network, and the library's machine-wide download lock (no timeout) is never taken                |

The compose bind mount overlays the copied source with the live tree, so what lasts from the copy is the populated
`/app/node_modules` volume. `docker/ensure-deps.sh` keeps that volume in step with the lockfile.

### `runtime` details worth knowing

- **Chromium is off by default** (about 200 MB). Only invoice rendering needs it. Turn it on with
  `--build-arg INSTALL_CHROMIUM=true`. Without it, the invoice and credit-note downloads
  (`GET /orders/{id}/invoice`, `/credit-notes/{creditNoteId}`) answer 500, which is visible. No mail carries an
  invoice, so nothing else changes. A shop whose buyers download invoices needs Chromium.
- **`npm ci --omit=dev --ignore-scripts`** is about 200 MB instead of 1.4 GB, and no transitive dependency runs code
  at build time.
- **npm, npx, corepack and yarn are deleted in the same layer as the install.** A later `RUN` would leave them in the
  layer below. Nothing starts through them, and npm bundles its own undici and tar.
- **The code is root-owned.** No `--chown`: `node` can read it and cannot rewrite it. Only `public/images` (used by the local driver), `tmp/storage`
  and `tmp/quarantine` belong to `node`, and each exists before its volume is mounted over it.
- **`apk upgrade` runs first, and stays.** The pinned Node tag is not rebuilt as fast as Alpine patches zlib and
  openssl, so the layer pulls the fixed packages itself. `docker/deploy.sh` passes the ISO week as `APK_REFRESH`, a
  cache key only: a new week re-runs the layer, so a server that deploys the same commit still gets that week's fixes.
  `docker/Dockerfile.backup` does the same with `apt-get upgrade`.
- **supercronic is built from source**, on a pinned Go image, and checked against the source tarball's SHA-256. The
  upstream release binaries embed the Go standard library they were built with, and that one carries fixable CVEs,
  which turns the image scan red. The source build is permanent. `docker/Dockerfile.backup` builds its own copy the
  same way: bump the version in both files.
- **`dumb-init` is PID 1**, so SIGTERM reaches Node and graceful shutdown in `src/serve.ts` can run.
- **`build` deletes `tests/` and `factories.ts`** after the type-check and before `runtime` copies `src/`.

## The production compose file

Three files make the stack, and the order matters:

| File                      | Holds                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------ |
| `compose.yaml`            | What both stacks share with the same value: service names, `app`'s build, image pins |
| `compose.override.yaml`   | Development. Compose auto-loads it, so a bare `docker compose up` is the dev stack   |
| `compose.production.yaml` | Production. Everything else a deployment needs                                       |

Always run production as `-f compose.yaml -f compose.production.yaml`. An explicit `-f` turns the auto-load
of the override off, so the development stack cannot arrive by accident. `docker/deploy.sh` always passes both.
A key lives in exactly one of the three files, so no overlay overrides a value and no `!reset` is needed.

### One deployment per client

A stack serves one client organisation. Many clients means many stacks, each with its own database and its
own domain, never one stack serving many. `COMPOSE_PROJECT_NAME` is the client's name and does two jobs: it
namespaces every container, network and volume, and it selects that client's config. Unset, nothing starts.

### Secrets are files, and each service gets only its own

Which service reads which secret file, in `clients/<name>/secrets/`. How to create them, managed backing
services and the rest: [Getting Started — Production](../first-deploy.md#secrets).

| Secret file                                                                                                                                                                                     | Read by                                                                                                                                        | Notes                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `mongo_root_password`                                                                                                                                                                           | `database`, `mongo-rs-init`                                                                                                                    | The only place the root account's password exists                                                                                       |
| `mongo_app_password`                                                                                                                                                                            | `database`, `app`, `cron`, `setup`                                                                                                             |                                                                                                                                         |
| `mongo_backup_password`                                                                                                                                                                         | `database`, `backup`, `restore-drill`                                                                                                          | The `backup` role's login. Never root                                                                                                   |
| `restic_password`                                                                                                                                                                               | `backup`, `restore-drill`                                                                                                                      | Encrypts every snapshot. Lose it, lose the backups                                                                                      |
| `restic_repository_env`                                                                                                                                                                         | `backup`, `restore-drill`                                                                                                                      | The repository's own login as `NAME=value` lines; empty for a local disk                                                                |
| `redis_password`                                                                                                                                                                                | `cache`, `app`, `cron`                                                                                                                         | The response cache (it evicts)                                                                                                          |
| `limits_password`                                                                                                                                                                               | `limits`, `app`, `cron`                                                                                                                        | Counters and single-use claims                                                                                                          |
| `rabbitmq_password`                                                                                                                                                                             | `queue`, `app`, `cron`                                                                                                                         |                                                                                                                                         |
| the app's keys (`token_access`, `token_refresh`, `totp_encryption_key`, `pii_encryption_key`, `webhook_secret_encryption_key`, `pseudonym_key`, `metrics_token`, `device_cookie_secret`)        | `app`, `cron`, `setup`                                                                                                                         | `cron` and `setup` hold keys they barely use: every script validates the whole configuration first, and that gate refuses a missing key |
| the integration secrets (`payment_webhook_secret`, `oauth_google_client_secret`, `oauth_github_client_secret`, `antibot_altcha_secret`, `antibot_turnstile_secret`, `posthog_personal_api_key`) | `app`, `cron`, `setup`                                                                                                                         | Optional: an empty file is unset. `setup` holds them because the configuration check runs before any script                             |
| `media_secret_key`, `media_rpc_secret`                                                                                                                                                          | `media` (`media_secret_key` also in the env, see [Secrets](../first-deploy.md#secrets)), `app`, `cron`, `setup`, `backup` (`media_secret_key`) | The image bucket's key and Garage's handshake key                                                                                       |
| `smtp_password`                                                                                                                                                                                 | `app`, `cron`, `setup`, `alertmanager` (monitoring profile)                                                                                    | Empty is unset. Alertmanager sends its mail through the app's own SMTP account                                                          |
| `alert_webhook_url`, `alert_heartbeat_token`, `alert_ntfy_url`, `alert_ntfy_token`, `alert_telegram_bot_token`, `alert_pushover_user_key`, `alert_pushover_token`                               | `alertmanager` (monitoring profile)                                                                                                            | Empty is unset: no webhook route, no phone push on that channel, no auth header on the heartbeat                                        |
| `backup_heartbeat_token`                                                                                                                                                                        | `backup` (backup profile)                                                                                                                      | Empty is unset. `restore-drill` never pings, so it does not mount it                                                                    |
| `zammad_api_token`                                                                                                                                                                              | `app`, `cron`, `worker`, `worker-heavy`                                                                                                        | Empty is unset. The integration user's token the `zammad` module sends to Zammad. `setup` does not hold it                              |
| `zammad_postgres_password`                                                                                                                                                                      | `zammad-init`, `-railsserver`, `-scheduler`, `-websocket` (helpdesk profile), `zammad-postgres`, `backup`                                      | The login of the `zammad` role, the one Zammad and the backup use. Required as a file even with the profile off                         |
| `zammad_postgres_superuser_password`                                                                                                                                                            | `zammad-postgres` (helpdesk profile)                                                                                                           | The bootstrap superuser's, administration only. Required as a file even with the profile off                                            |
| `metrics_token`                                                                                                                                                                                 | `prometheus` (monitoring profile)                                                                                                              | Its scrape credential, the same file the app reads                                                                                      |

### One-shot setup

`setup` runs `db:sync` and `access:bootstrap` once, then exits: the equivalent of an `initContainer` or a
one-off Job. `app`, `worker` and `cron` wait for it to finish successfully, so a fresh deployment has its indexes and its
shop's row before anything serves a request.

## Do it

1. Pick a host with root and a container runtime: [capability matrix](../hosting.md#_3-·-the-capability-matrix).
2. Follow [Getting Started — Production](../first-deploy.md).
3. Update with [Deploy and rollback](../deploy-and-rollback.md).
4. Run two clients on one machine: [Two Client Stacks](../two-client-stacks.md).

## Read next

- [Getting Started — Production](../first-deploy.md)
- [Deployment hardening](../deployment-hardening.md)
