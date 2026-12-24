---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: docker/
files: 33
updated: 2026-12-24T23:45:50.274434+00:00
---

# docker/

## Purpose

`docker/` holds the shell scripts, configs and drills that support the project's container stacks (dev and production compose). It covers deploy and rollback, MongoDB bootstrap, backups and restore, observability (Prometheus, Alertmanager, Loki, Gatus, Umami), and the end-to-end drills and smoke tests that prove those pieces work. The compose files themselves live at the repository root. This directory supplies what runs inside and alongside them.

## Key parts

- **Deploy**
  - `deploy.sh` deploys one client's production stack and verifies it came up healthy. It rolls back automatically to the previous good image if it didn't, and it also has a `--rollback` mode. The per-client deploy log is the only record of which image to return to.
  - `deploy-prune.sh` prunes images for the current client only, so one client's deploy never removes an image another client needs for rollback.
- **Drills and smoke tests**
  - `drill-lib.sh` is the shared library the production-compose drills source. It builds a throwaway client with generated secrets and labels containers `crew: boilerplate`.
  - `deploy-drill.sh` exercises a good deploy, a refused deploy with auto-rollback, and a manual rollback.
  - `dependency-drill.sh` stops the database, cache, queue and rate-limit store in turn, then checks behavior and recovery. Unexpected behavior is reported as a FINDING.
  - `boot-check.sh` boots the production image against a real MongoDB. It checks that the web and worker entries answer `/livez` and that the `node` user can't write under `/app/src`.
  - `e2e-media-rig.sh` runs the frontend's Cypress image specs against Garage (S3), the dev Caddy edge and the backend.
- **MongoDB and dev setup**
  - `mongo-entrypoint.sh` wraps the official image entrypoint. On first boot it creates the replica-set keyFile and TLS certificates before handing off to the image's own entrypoint.
  - `mongo-init.js` creates least-privilege users for the app and the backup container.
  - `mongo-rs-init.sh` initiates the single-node replica set `rs0` and waits for PRIMARY.
  - `ensure-deps.sh` runs `npm ci` when the lockfile and the persistent `/app/node_modules` volume have drifted apart.
- **`backup/`**
  - `entrypoint.sh` generates and validates a crontab, then `exec`s `supercronic`.
  - `common.sh` is the sourced library. It holds `BACKUP_*` defaults, restic environment, logging, the heartbeat and the S3 and Mongo helpers.
  - `backup.sh` runs one cycle: Mongo dump into restic, counts snapshot, media bucket mirror and backup, retention, heartbeat.
  - `maintenance.sh` runs an optional prune and a rotating `restic check` slice.
  - `server-maintenance.sh` runs `forget --prune` and `check` on the append-only second-machine server.
  - `restore-drill.sh` and `drill.sh` prove restore works. `drill.sh` is the end-to-end version.
  - Design docs: `docs/operate/backups.md`.
- **`observability/`**
  - Prometheus: dev and production configs, infra alert rules, and their `promtool` unit tests.
  - Alertmanager: a config template, a render script and a routing test script.
  - Loki: server config and app error-rate rules, plus a rules smoke test.
  - `gatus.dev.config.yaml` is a local stand-in for the off-host heartbeat service.
  - `umami-init.sh` sets Umami admin credentials and pre-creates a website.
  - `validate-configs.sh` validates the production Loki and Alloy configs using the pinned images.
- **`proxy/validate-configs.sh`** validates the nginx and Caddy snippets using the pinned images.
- **`.hadolint.yaml`** configures the Dockerfile lint, which covers `docker/Dockerfile` and `docker/Dockerfile.backup`. It runs in the `hadolint` job of `ci.yml`.

## How it connects

The only recorded dependency is the repository root. The scripts expect to run from there. `drill-lib.sh` requires callers to `cd` to the repo root, and the drills use the root `compose.yaml` and `compose.production.yaml`. Several scripts are run through `npm run` entries (`backup:drill`, `deploy:drill`, `dependency:drill`). CI runs `boot-check.sh`, the backup drill (`backup-drill` job), `hadolint` and the `alert-rules` job from `ci.yml`. Operator documentation lives under `docs/operate/`, and many scripts point to it in their headers.

## Where to start

- `docker/deploy.sh` is the production deploy and rollback path, and `docs/operate/deploy-and-rollback.md` explains it.
- `docker/backup/common.sh` shows the `BACKUP_*` configuration and the shared helpers that all backup scripts use. Read it before `backup.sh`.

## Connected modules
[[boilerplate-node-backend_ROOT|/ (repository root)]]

## Files
- `docker/.hadolint.yaml` — Configuration for hadolint, the Dockerfile linter. Per its header comment, it applies to `docker/Dockerfile` and `docker/Dockerfile.backup` and is run by the `hadolint` job of `ci.yml`. The file only ignores rules that don't apply to this project, so any new finding fails the job.
- `docker/backup/backup.sh` — Runs one backup cycle for the stack. It dumps the MongoDB database straight into a restic repository, stores the dump's per-collection counts as a small companion snapshot, and mirrors and backs up the media bucket. It then applies the retention policy and reports success or failure through the heartbeat. supercronic runs it on `BACKUP_SCHEDULE`. Design and failure behaviour are documented in `docs/operate/backups.md#one-run`.
- `docker/backup/common.sh` — Shared Bash library sourced (never run directly) by the backup scripts. It sets defaults for the `BACKUP_*` configuration knobs, exports restic's environment, and loads the repository credentials. It also provides logging, secret-file reading, a heartbeat to an off-host Gatus endpoint, a job wrapper, S3 and MongoDB helpers, and a parser for per-collection document counts. Design docs are in `docs/operate/backups.md`.
- `docker/backup/drill.sh` — An end-to-end proof of the backup system, run with plain `docker run` (no compose, no published host ports). It starts a real replica-set Mongo and a real Garage media bucket, backs them up with the backup image into a local restic repository, and checks deduplication and the restore path. It also checks that a damaged repository fails the drill, and exercises the second-machine "append-only" rclone server kit. It leaves nothing behind. Run it with `npm run backup:drill`, or in CI as the `backup-drill` job. Docs: `docs/operate/backups.md#the-restore-drill`.
- `docker/backup/entrypoint.sh` — Start script for the `backup` container service. It generates a crontab from environment variables, validates it, and then replaces itself with `supercronic` to run the scheduled jobs. The script's header comment points to `docs/operate/backups.md#the-knobs` for the design.
- `docker/backup/maintenance.sh` — Weekly repository upkeep script, run by supercronic on the `BACKUP_CHECK_SCHEDULE` schedule. It optionally prunes the restic repository to reclaim space released by `forget`. It then runs `restic check` on a rotating slice of the stored data, so a corrupted pack is found long before a restore is needed. If it fails, it pings the same heartbeat red. The next good backup turns the heartbeat green again. The design is documented in `docs/operate/backups.md#integrity-check`.
- `docker/backup/restore-drill.sh` — A Bash script that proves the latest backup can actually be restored and reports how long that took (the expected downtime on a bad day). It restores into throwaway targets only and never touches a live database. It exits 0 only if every step passes. The design is documented in `docs/operate/backups.md#the-restore-drill`.
- `docker/backup/server-maintenance.sh` — Upkeep script for the backup server (the "second machine"), run by supercronic on `BACKUP_SERVER_SCHEDULE`. For every client repository on the server's local disk it runs `restic forget --prune` and `restic check --read-data-subset`. Clients can only add snapshots (the server is append-only), so this is the one place old snapshots are deleted, since it accesses the disk directly.
- `docker/boot-check.sh` — A smoke test for the production Docker image. It boots the image against a real MongoDB and checks two things a unit test can't. First, both the web entry and the worker entry start (production config validation included) and answer `/livez`. Second, the runtime user (`node`) can't write under `/app/src`, because the code is root-owned. CI and developers run the same script, so the two can't drift apart.
- `docker/dependency-drill.sh` — An end-to-end drill that shows what the app does while one of its backing services is down. It runs against the real production compose stack with a throwaway client. For each of `database`, `cache`, `queue` and `limits` (the rate-limit Redis), it checks baseline, stops the service, checks behavior, then restarts it and checks recovery. It then checks that the note-create rate limit still refuses writes from in-process memory while the limits store is down. Unexpected behavior is recorded as a FINDING for the owner to card, never auto-fixed, and the script exits 1 if there are any. Run it with `npm run dependency:drill`. Docs are in `docs/operate/dependency-drill.md`.
- `docker/deploy-drill.sh` — End-to-end drill of `docker/deploy.sh` against the real production compose file (`compose.yaml` + `compose.production.yaml`), using a throwaway client with generated secrets under the gitignored `clients/` directory. It checks a good deploy, a refused broken deploy with auto-rollback, and a manual `--rollback`. Run it with `npm run deploy:drill`. Docs: `docs/operate/deploy-and-rollback.md#the-drill`.
- `docker/deploy-prune.sh` — Defines the two image-prune helpers used during a deploy. Per its header comment, `docker/deploy.sh` and `docker/deploy-drill.sh` source this file. Both functions touch only the current client's repositories (`boilerplate-api-<client>`, `boilerplate-backup-<client>`). This means a deploy for one client never deletes an image that another client on the same host may need for a rollback.
- `docker/deploy.sh` — Deploys one client's production compose stack, verifies it came up healthy, and automatically rolls back to the previous good image if it did not. It also supports an explicit `--rollback` mode. Every good state is recorded in a per-client deploy log, which is the only record of which image to go back to.
- `docker/drill-lib.sh` — A sourced-only shell library shared by the production-compose "drill" scripts. It builds a throwaway client directory with generated secrets and an `.env`, labels every container it starts with `crew: boilerplate`, and offers helpers to find, clean up, and verify a compose project's containers. Callers must `cd` to the repo root and set `ENGINE` (the container engine command) before sourcing it.
- `docker/e2e-media-rig.sh` — A one-shot live end-to-end rig for the S3 image path. It starts Garage as the bucket, the dev edge (Caddy) on `:3000`, and the backend on `:3001` with `NODE_MEDIA_DRIVER=s3`. It then runs the paired frontend's Cypress image specs against that stack. The compose stack proves the S3 path by itself, and this script proves it against the frontend's journeys.
- `docker/ensure-deps.sh` — A POSIX shell script that keeps `/app/node_modules` in sync with the npm lockfile under `/app` for the dev compose services. Compose mounts `/app/node_modules` as a volume that outlives the container, so it keeps the install from the day it was created. A dependency added later would be missing until this script runs `npm ci`.
- `docker/mongo-entrypoint.sh` — A wrapper around the official MongoDB image's own entrypoint. On first boot it creates the replica-set keyFile and the wire-TLS certificates, with the right ownership, before mongod reads them. It runs as root, then `exec`s the image's entrypoint, which drops to the `mongodb` user (uid/gid 999) through `gosu`. The header comment explains why it is a wrapper and not a separate one-shot service. podman-compose 1.6/libpod refuses to start anything that transitively requires an already-exited container, so the one-shot service broke every service two levels below it.
- `docker/mongo-init.js` — MongoDB first-run initialization script, placed under `docker-entrypoint-initdb.d`. It creates least-privilege database users so the application and the backup container never authenticate as the instance's root account. It runs through `mongosh`, already authenticated as `MONGO_INITDB_ROOT_*`.
- `docker/mongo-rs-init.sh` — A one-shot Bash script that initiates the single-node MongoDB replica set `rs0` on the `database` service, then waits until that node is PRIMARY before exiting. It runs against the real `--replSet`-enabled mongod. A separate init script can't do this, because the entrypoint's temporary init-script standalone runs without `--replSet`, so `rs.initiate()` fails there.
- `docker/observability/alertmanager-render.sh` — A POSIX `sh` script (the image is busybox: no `envsubst`, no bash) that renders an Alertmanager config from a template using environment variables. When extra arguments are given, it then `exec`s Alertmanager on the result. It decides which notification channels are enabled, keeps secrets out of the config, and writes the secrets to separate files. Its header points to `docs/operate/prometheus.md#alert-routing` for the rationale.
- `docker/observability/alertmanager-routes-test.sh` — A POSIX shell test script that checks the Alertmanager config rendering and alert routing. For many combinations of environment "knobs", it renders the config template, validates the result with `amtool check-config`, and asserts which receiver each alert lands on with `amtool config routes test`. It also starts a real `alertmanager` daemon to check the inhibit rules, because `amtool` has no static test for those. It runs inside the Alertmanager image, which carries `amtool` and busybox:
- `docker/observability/alertmanager.config.template.yaml` — Template for Alertmanager's routing config, rendered at container start. A template is needed because Alertmanager reads no env vars, and the email `to`/`from`/`smarthost` settings have no `_file` form. The knobs are therefore filled in before the daemon starts. The same routing applies to every client.
- `docker/observability/gatus.dev.config.yaml` — Gatus configuration for the local Docker stack. It stands in for the off-host heartbeat service that production runs on another machine, so the whole alert chain can be drilled locally. It differs from the production setup only in where it sends mail (mailpit) and how fast it reacts. The production example's `/livez` and TLS checks are omitted because there is nothing to watch for them locally.
- `docker/observability/loki-rules-test.sh` — A smoke test that proves the Loki alerting rules load, parse and evaluate. `promtool` can't read LogQL, and `loki -verify-config` doesn't read rule files, so the script starts a throwaway Loki container and asks its ruler. It does not check that a rule fires, and it does not assert the threshold.
- `docker/observability/loki.app.rules.yaml` — Loki ruler rule file that raises a warning when any backend process logs too many error lines. It covers the API, the workers and the cron container with one alert, based on the JSON log labels that Alloy attaches to shipped container logs. It applies when the `logs` compose profile (or `observability` locally) is running.
- `docker/observability/loki.config.yaml` — Configures a single-process, local-mode Loki instance for the observability stack. Loki needs explicit schema and storage settings even for local use, so this file sets up filesystem storage, a short retention window, and an in-memory ring for quick log debugging.
- `docker/observability/prometheus.config.yaml` — Prometheus configuration for the dev `observability` profile. It covers the host layer (Prometheus itself and Alertmanager), loads alert rules mounted into the container, and picks up the app's scrape jobs from files that a compose file mounts, when a tier provides them.
- `docker/observability/prometheus.infra-rules.test.yaml` — Unit tests for the alert rules in `prometheus.infra-rules.yaml`, run with `promtool test rules`. The header says CI runs it in the `alert-rules` job of the CI workflow (`ci.yml`). It has one firing case per alert, plus a quiet (no alert) case for the two alerts that read a counter.
- `docker/observability/prometheus.infra-rules.yaml` — Prometheus alerting rules about the alerting pipeline itself and the host it runs on. They use only Prometheus, Alertmanager and node_exporter metrics, never the app's, so they load on every tier whether or not the app rules are loaded. Both compose files mount the file. Alert routing is documented in `docs/operate/prometheus.md#alert-routing`.
- `docker/observability/prometheus.production.config.yaml` — Prometheus configuration for the production `monitoring` profile. It covers the host layer (node_exporter, Prometheus itself, Alertmanager) and loads the alert rules mounted under `/etc/prometheus/rules`. It is a separate file from the dev config because dev has no node_exporter to scrape.
- `docker/observability/umami-init.sh` — A one-shot POSIX shell init script for Umami (the analytics service). Umami has no environment variable for admin credentials, because it always seeds a fixed `admin` / `umami` account on first boot. This script waits for that account to exist, then overwrites its username and password with values from the environment. It also pre-creates a website with a known ID, so the stack is ready to log in to and the frontend's `data-website-id` is known up front.
- `docker/observability/validate-configs.sh` — A Bash script that validates the observability configs production runs (Loki, Alloy). If the `faro` profile exists, it also validates the Faro Alloy config and the nginx proxy snippet. Each check runs in a container using the image the repository pins. This way an image version bump and a config the new version rejects can't land separately. Dev-only configs are skipped, since a bad one fails immediately on `compose up`. Run it with `bash docker/observability/validate-configs.sh`. It needs `docker` or the podman shim.
- `docker/proxy/validate-configs.sh` — A Bash script that validates the operator-facing proxy snippets (nginx and Caddy) using the container images the repository pins. This keeps an image version bump and a snippet that the new version rejects from landing separately. Run it with `bash docker/proxy/validate-configs.sh`. It needs a container engine (`docker`, or the podman shim).

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
