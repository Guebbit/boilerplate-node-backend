---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docker/
files: 33
updated: 2026-12-19T04:52:04.936369+00:00
---

# docker/

## Purpose

`docker/` holds the container and operations tooling for the production stack. It covers the scripts that build, boot, deploy, back up and monitor it. It also holds the "drill" scripts that prove those things work end to end. The directory has Dockerfile lint config, MongoDB bootstrapping, the backup container's scripts, deploy and rollback, and observability configs for Prometheus, Alertmanager, Loki and Gatus. Most scripts are shell, and each is meant to be run by CI, by `npm run` targets, or by a container entrypoint.

## Key parts

- **Image checks**
  - `.hadolint.yaml` configures the Dockerfile linter for `Dockerfile` and `Dockerfile.backup`. Each ignored rule has a documented reason.
  - `boot-check.sh` boots the production image against a real MongoDB. It checks that the web and worker entries answer `/livez` and that the `node` user can't write under `/app/src`.
  - `ensure-deps.sh` runs `npm ci` in the dev compose services so the persistent `node_modules` volume matches the lockfile.
- **MongoDB bootstrap**
  - `mongo-entrypoint.sh` wraps the official entrypoint. It creates the replica-set keyFile and TLS certs with the right ownership.
  - `mongo-init.js` creates least-privilege users for the app and the backup container.
  - `mongo-rs-init.sh` initiates the single-node replica set `rs0` and waits for PRIMARY.
- **Backups** (`backup/`)
  - `entrypoint.sh` builds and validates a crontab, then hands over to `supercronic`.
  - `common.sh` is the shared library. It holds the `BACKUP_*` defaults, restic environment, logging, heartbeat and S3/Mongo helpers.
  - `backup.sh` runs one backup cycle. It dumps Mongo into restic, mirrors the media bucket, applies retention and reports the result through the heartbeat.
  - `maintenance.sh` runs weekly prune and integrity checks.
  - `server-maintenance.sh` does the same upkeep on the append-only second machine.
  - `restore-drill.sh` and `drill.sh` prove restores and the whole backup system.
- **Deploy**
  - `deploy.sh` deploys one client's compose stack, verifies health, and rolls back automatically or on `--rollback`. It keeps a per-client deploy log.
  - `deploy-prune.sh` holds the image-prune helpers. They only touch the current client's repositories.
- **Drills**
  - `drill-lib.sh` is the shared library for the production-compose drills. It builds a throwaway client with generated secrets and labels its containers.
  - `deploy-drill.sh` and `dependency-drill.sh` use that library to test the deploy flow and the app's behavior when a backing service is down.
  - `e2e-media-rig.sh` runs the paired frontend's Cypress image specs against Garage, Caddy and the backend with the S3 media driver.
- **Observability** (`observability/`)
  - Prometheus: dev and production configs plus infra alert rules and their `promtool` unit tests.
  - Alertmanager: a config template, `alertmanager-render.sh` to render it from environment variables, and `alertmanager-routes-test.sh` to test routing and inhibition.
  - Loki: a local config and an app error-rate rule file, plus `loki-rules-test.sh`.
  - `gatus.dev.config.yaml` stands in locally for the off-host heartbeat service.
  - `umami-init.sh` sets Umami's admin credentials and pre-creates a website.
  - `validate-configs.sh` checks the production Loki and Alloy configs, and the Faro ones if that profile exists, against the pinned images.
- **Proxy** (`proxy/`): `validate-configs.sh` checks the nginx and Caddy snippets against the images the repo pins.

## How it connects

- **Repository root:** The scripts run from the repo root. `drill-lib.sh` requires callers to `cd` there and set `ENGINE`. The drills use the root `compose.yaml` and `compose.production.yaml`, and write throwaway clients under the gitignored `clients/` directory. The root `npm run` targets (`backup:drill`, `deploy:drill`, `dependency:drill`) and CI jobs such as `backup-drill` and `alert-rules` call these scripts. The `docker/Dockerfile` and `Dockerfile.backup` that the lint config and `boot-check.sh` refer to are also part of this build.
- **`docs/operate/`:** Many script headers point to the operator docs for design and failure behavior: `backups.md`, `deploy-and-rollback.md`, `dependency-drill.md` and `prometheus.md`.

## Where to start

- `docker/deploy.sh`, with `docs/operate/deploy-and-rollback.md`, for how a client's stack is deployed, verified and rolled back.
- `docker/backup/common.sh` and `docker/backup/backup.sh`, with `docs/operate/backups.md`, for the backup configuration knobs and the backup cycle.

## Connected modules
```mermaid
flowchart LR
    m_docker["docker/"]
    m_docs_operate["docs/operate/<br/>34 files"]
    m_docker --- m_docs_operate
    style m_docker stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_docs_operate|docs/operate/]]

## Files
- `docker/.hadolint.yaml` — Configuration for hadolint, the Dockerfile linter, applied to `docker/Dockerfile` and `docker/Dockerfile.backup`. It ignores a small set of rules that don't apply to this project, each with a documented reason, so any new finding fails the CI job.
- `docker/backup/backup.sh` — Runs one backup cycle for the stack. It dumps the MongoDB database straight into a restic repository, stores the dump's per-collection counts as a small companion snapshot, and mirrors and backs up the media bucket. It then applies the retention policy and reports success or failure through the heartbeat. supercronic runs it on `BACKUP_SCHEDULE`. Design and failure behaviour are documented in `docs/operate/backups.md#one-run`.
- `docker/backup/common.sh` — Shared Bash library sourced (never run directly) by the backup scripts. It sets defaults for the `BACKUP_*` configuration knobs, exports restic's environment, and loads the repository credentials. It also provides logging, secret-file reading, a heartbeat to an off-host Gatus endpoint, a job wrapper, S3 and MongoDB helpers, and a parser for per-collection document counts. Design docs are in `docs/operate/backups.md`.
- `docker/backup/drill.sh` — An end-to-end proof of the backup system, run with plain `docker run` (no compose, no published host ports). It starts a real replica-set Mongo and a real Garage media bucket, backs them up with the backup image into a local restic repository, and checks deduplication and the restore path. It also checks that a damaged repository fails the drill, and exercises the second-machine "append-only" rclone server kit. It leaves nothing behind. Run it with `npm run backup:drill`, or in CI as the `backup-drill` job. Docs: `docs/operate/backups.md#the-restore-drill`.
- `docker/backup/entrypoint.sh` — Start script for the `backup` container service. It generates a crontab from environment variables, validates it, and then replaces itself with `supercronic` to run the scheduled jobs. The script's header comment points to `docs/operate/backups.md#the-knobs` for the design.
- `docker/backup/maintenance.sh` — Weekly repository upkeep script, run by supercronic on `BACKUP_CHECK_SCHEDULE`. It optionally prunes the restic repository to reclaim space that `forget` released. It then runs an integrity check that reads a slice of the stored data. Each run reads a different slice, so a corrupted pack is found well before a restore needs it. Design notes are in `docs/operate/backups.md#integrity-check`.
- `docker/backup/restore-drill.sh` — A shell script that proves the latest backup can be restored and reports how long that took. It restores the newest database snapshot into a throwaway Mongo instance and checks collection counts against those saved at backup time. It also restores the files snapshot and, if that snapshot contains the media mirror, loads it into a throwaway bucket and compares the two. It finishes with a partial `restic check`. It exits 0 only if every step passes. It never touches a live database. The elapsed time is printed as the expected downtime on a bad day. The design is documented in `docs/operate/backups.md#the-restore-drill`.
- `docker/backup/server-maintenance.sh` — Upkeep script for the backup server (the "second machine"), run by supercronic on `BACKUP_SERVER_SCHEDULE`. For every client repository on the server's local disk it runs `restic forget --prune` and `restic check --read-data-subset`. Clients can only add snapshots (the server is append-only), so this is the one place old snapshots are deleted, since it accesses the disk directly.
- `docker/boot-check.sh` — A smoke test for the production Docker image. It boots the image against a real MongoDB and checks two things a unit test can't. First, both the web entry and the worker entry start (production config validation included) and answer `/livez`. Second, the runtime user (`node`) can't write under `/app/src`, because the code is root-owned. CI and developers run the same script, so the two can't drift apart.
- `docker/dependency-drill.sh` — An end-to-end drill that shows what the app does while one of its backing services is down. It runs against the real production compose stack with a throwaway client. For each of `database`, `cache`, `queue` and `limits` (the rate-limit Redis), it checks baseline, stops the service, checks behavior, then restarts it and checks recovery. It then checks that the note-create rate limit still refuses writes from in-process memory while the limits store is down. Unexpected behavior is recorded as a FINDING for the owner to card, never auto-fixed, and the script exits 1 if there are any. Run it with `npm run dependency:drill`. Docs are in `docs/operate/dependency-drill.md`.
- `docker/deploy-drill.sh` — End-to-end drill of `docker/deploy.sh` against the real production compose file (`compose.yaml` + `compose.production.yaml`), using a throwaway client with generated secrets under the gitignored `clients/` directory. It checks a good deploy, a refused broken deploy with auto-rollback, and a manual `--rollback`. Run it with `npm run deploy:drill`. Docs: `docs/operate/deploy-and-rollback.md#the-drill`.
- `docker/deploy-prune.sh` — Defines the two image-prune helpers used during a deploy. Per its header comment, `docker/deploy.sh` and `docker/deploy-drill.sh` source this file. Both functions touch only the current client's repositories (`boilerplate-api-<client>`, `boilerplate-backup-<client>`). This means a deploy for one client never deletes an image that another client on the same host may need for a rollback.
- `docker/deploy.sh` — Deploys one client's production compose stack, verifies it came up healthy, and automatically rolls back to the previous good image if it did not. It also supports an explicit `--rollback` mode. Every good state is recorded in a per-client deploy log, which is the only record of which image to go back to.
- `docker/drill-lib.sh` — A sourced-only shell library shared by the production-compose "drill" scripts. It builds a throwaway client directory with generated secrets and an `.env`, labels every container it starts with `crew: boilerplate`, and offers helpers to find, clean up, and verify a compose project's containers. Callers must `cd` to the repo root and set `ENGINE` (the container engine command) before sourcing it.
- `docker/e2e-media-rig.sh` — A one-shot live end-to-end rig for the S3 image path. It starts Garage as the bucket, the dev edge (Caddy) on `:3000`, and the backend on `:3001` with `NODE_MEDIA_DRIVER=s3`. It then runs the paired frontend's Cypress image specs against that stack. The compose stack proves the S3 path by itself, and this script proves it against the frontend's journeys.
- `docker/ensure-deps.sh` — A POSIX shell script that keeps `/app/node_modules` in sync with the lockfile for the dev compose services. Compose mounts `/app/node_modules` as a volume that outlives the container, so it keeps its original install. A dependency added later would be missing until this script runs `npm ci`.
- `docker/mongo-entrypoint.sh` — A wrapper entrypoint for the MongoDB container. Before handing off to the official image's own entrypoint (`docker-entrypoint.sh`, supplied by the base image rather than this repository), it makes sure the replica-set keyFile and the wire-TLS certificates exist with the right ownership. It runs as root so it can `chown` files to the `mongodb` user (uid/gid 999). The image's entrypoint then drops to that user with `gosu` to run mongod. It replaced an earlier one-shot sibling service. podman-compose 1.6/libpod refuses to start anything that transitively requires an already-exited container, and that broke services two levels below it.
- `docker/mongo-init.js` — MongoDB first-run initialization script, placed under `docker-entrypoint-initdb.d`. It creates least-privilege database users so the application and the backup container never authenticate as the instance's root account. It runs through `mongosh`, already authenticated as `MONGO_INITDB_ROOT_*`.
- `docker/mongo-rs-init.sh` — A one-shot Bash script that initiates the single-node MongoDB replica set `rs0` on the `database` service, then waits until that node is PRIMARY before exiting. It runs against the real `--replSet`-enabled mongod. A separate init script can't do this, because the entrypoint's temporary init-script standalone runs without `--replSet`, so `rs.initiate()` fails there.
- `docker/observability/alertmanager-render.sh` — A POSIX `sh` script (the image is busybox: no `envsubst`, no bash) that renders an Alertmanager config from a template using environment variables. When extra arguments are given, it then `exec`s Alertmanager on the result. It decides which notification channels are enabled, keeps secrets out of the config, and writes the secrets to separate files. Its header points to `docs/operate/prometheus.md#alert-routing` for the rationale.
- `docker/observability/alertmanager-routes-test.sh` — A POSIX shell test script that verifies the Alertmanager alert routing and inhibit rules. It renders the config template for many combinations of environment "knobs" (email, webhook, heartbeat, ntfy, Telegram, Pushover, and `*_FILE` secret variants). It validates each result with `amtool check-config` and asserts which receiver each alert lands on with `amtool config routes test`. It also starts a real `alertmanager` daemon to check what the inhibit rules hold back. It is meant to run inside the `prom/alertmanager` image, which has `amtool` and busybox. The header comment gives the `docker run` command.
- `docker/observability/alertmanager.config.template.yaml` — A template for the Alertmanager configuration. `alertmanager-render.sh` renders it when the container starts. Alertmanager reads no environment variables, and the email to/from/smarthost settings have no `_file` form, so the values are filled in before the daemon starts. Every client gets the same routing.
- `docker/observability/gatus.dev.config.yaml` — Gatus configuration for the local Docker stack. It stands in for the off-host heartbeat service that production runs on another machine, so the whole alert chain can be drilled locally. It differs from the production setup only in where it sends mail (mailpit) and how fast it reacts. The production example's `/livez` and TLS checks are omitted because there is nothing to watch for them locally.
- `docker/observability/loki-rules-test.sh` — A smoke test that proves the Loki alert rules load, parse and evaluate. `promtool` can't read LogQL, and `loki -verify-config` doesn't read rule files, so the script runs Loki itself. It starts a throwaway container from the image pinned in the compose file, with the production config and the rules mounted where compose mounts them. Then it asks the ruler what it loaded. It does not make a rule fire, and it does not assert the threshold.
- `docker/observability/loki.app.rules.yaml` — A Loki ruler rule file that alerts when any backend process logs too many error lines. It covers the API, the workers and the cron container with a single rule. It works from the container logs Alloy ships (compose profile `logs`, or `observability` locally).
- `docker/observability/loki.config.yaml` — Configuration for a single-process, local-development Loki instance. Loki needs explicit schema and storage settings even in local mode, so this file sets up filesystem-backed storage, a small query cache, and one-week retention for quick log debugging.
- `docker/observability/prometheus.config.yaml` — Prometheus configuration for the dev `observability` compose profile. It defines the host layer (Prometheus itself and Alertmanager), loads alert rules mounted under `/etc/prometheus/rules`, and pulls in app scrape jobs from files mounted under `/etc/prometheus/scrape.d`.
- `docker/observability/prometheus.infra-rules.test.yaml` — Unit tests for the alert rules in `prometheus.infra-rules.yaml`, run with `promtool test rules`. The header says CI runs it in the `alert-rules` job of the `ci.yml` workflow. There is one firing case per alert, plus a quiet (no-alert) case for the two alerts that read a counter.
- `docker/observability/prometheus.infra-rules.yaml` — Prometheus alerting rules about the alerting pipeline itself and the host it runs on. They use only the metrics of Prometheus, Alertmanager and node_exporter, never the app's metrics. They therefore load on every tier, with or without the app rules. Both compose files mount the file. Alert routing is documented in `docs/operate/prometheus.md#alert-routing`.
- `docker/observability/prometheus.production.config.yaml` — Prometheus configuration for the production `monitoring` profile. It covers the host layer (node_exporter, Prometheus itself, Alertmanager) and loads the alert rules mounted under `/etc/prometheus/rules`. It is separate from the dev config because dev has no node_exporter to scrape.
- `docker/observability/umami-init.sh` — A one-shot POSIX shell init script for Umami (the analytics service). Umami has no environment variable for admin credentials, because it always seeds a fixed `admin` / `umami` account on first boot. This script waits for that account to exist, then overwrites its username and password with values from the environment. It also pre-creates a website with a known ID, so the stack is ready to log in to and the frontend's `data-website-id` is known up front.
- `docker/observability/validate-configs.sh` — A Bash script that validates the observability configs production runs (Loki, Alloy). If the `faro` profile exists, it also validates the Faro Alloy config and the nginx proxy snippet. Each check runs in a container using the image the repository pins. This way an image version bump and a config the new version rejects can't land separately. Dev-only configs are skipped, since a bad one fails immediately on `compose up`. Run it with `bash docker/observability/validate-configs.sh`. It needs `docker` or the podman shim.
- `docker/proxy/validate-configs.sh` — A Bash script that validates the operator-facing proxy snippets (nginx and Caddy) using the container images the repository itself pins. It exists so an image version bump and a snippet that the new version rejects can't land separately. Run it with `bash docker/proxy/validate-configs.sh`. It needs a container engine (`docker`, or the podman shim).

---
[[target-repo_INDEX|← target-repo index]]
