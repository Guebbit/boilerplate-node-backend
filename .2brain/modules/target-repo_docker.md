---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docker/
files: 33
updated: 2026-12-14T09:36:03.201756+00:00
---

# docker/

## Purpose

`docker/` holds the container-side operational tooling for the stack: the scripts that start, deploy, back up, monitor and smoke-test it. It covers MongoDB bootstrap, the backup image's scripts, deploy and rollback, observability configs (Prometheus, Alertmanager, Loki, Gatus, Umami), and a set of end-to-end "drill" scripts that prove the production compose setup behaves as documented. It also holds the hadolint config for the Dockerfiles.

## Key parts

- **Deploy and rollback**
  - `deploy.sh` deploys one client's production compose stack, verifies health, and auto-rolls back to the previous good image. It also supports `--rollback`, and its per-client deploy log is the only record of which image to go back to.
  - `deploy-prune.sh` is sourced by `deploy.sh` and `deploy-drill.sh`. It prunes only the current client's images, so other clients on the host keep their rollback images.
- **Drills (end-to-end proofs)**
  - `drill-lib.sh` is the sourced-only shared library. It builds a throwaway client with generated secrets and labels containers `crew: boilerplate`.
  - `deploy-drill.sh` (`npm run deploy:drill`) checks a good deploy, a refused broken deploy with auto-rollback, and a manual rollback.
  - `dependency-drill.sh` (`npm run dependency:drill`) stops the database, cache, queue and rate-limit Redis one at a time and checks `/readyz`, reads and writes. It reports unexpected behaviour as a FINDING and never auto-fixes.
  - `e2e-media-rig.sh` runs the frontend's Cypress image specs against Garage (S3), Caddy and the backend.
  - `boot-check.sh` boots the production image against a real MongoDB. It checks that the web and worker entries answer `/livez`, and that the `node` user can't write under `/app/src`.
- **Backup (`backup/`)**
  - `common.sh` is the shared, sourced library: knobs, restic environment, and helpers for logging, heartbeats, rclone mirroring and mongodump.
  - `entrypoint.sh` generates and validates the crontab, then execs `supercronic`.
  - `backup.sh` runs one cycle. It dumps Mongo into restic, backs up the media bucket, applies retention and reports via heartbeat.
  - `maintenance.sh` does the weekly optional prune and a `restic check` on a rotating data subset.
  - `server-maintenance.sh` runs on the append-only "second machine". It is the only place old snapshots are pruned.
  - `restore-drill.sh` and `drill.sh` prove restores work. `drill.sh` also covers deduplication, a damaged repository and the append-only rclone server kit.
- **MongoDB bootstrap**
  - `mongo-entrypoint.sh` creates the keyFile and TLS certs on first boot, then hands off to the official entrypoint.
  - `mongo-init.js` creates least-privilege app and backup users.
  - `mongo-rs-init.sh` initiates replica set `rs0` and waits for PRIMARY.
- **Dev helper**
  - `ensure-deps.sh` runs `npm ci` so the persistent `/app/node_modules` volume stays in sync with the lockfile.
- **Observability (`observability/`)**
  - Alertmanager: `alertmanager-render.sh` renders `alertmanager.config.template.yaml` from environment variables. `alertmanager-routes-test.sh` checks routing and inhibit rules with `amtool`.
  - Prometheus: dev and production configs, plus `prometheus.infra-rules.yaml` and its `promtool` unit tests.
  - Loki: `loki.config.yaml` (local dev), `loki.app.rules.yaml` (error-rate alert) and `loki-rules-test.sh`.
  - `gatus.dev.config.yaml` stands in locally for the off-host heartbeat service.
  - `umami-init.sh` sets Umami's admin credentials and pre-creates a website with a known ID.
  - `validate-configs.sh` checks the production Loki and Alloy configs, and the Faro ones if that profile exists, against the pinned images.
- **Linting and validation**
  - `.hadolint.yaml` covers `Dockerfile` and `Dockerfile.backup`, with documented ignores so any new finding fails CI.
  - `proxy/validate-configs.sh` checks the nginx and Caddy snippets with the pinned images.

## How it connects

- **Repository root:** the scripts run against the root `compose.yaml` and `compose.production.yaml`, and `docker/Dockerfile` and `Dockerfile.backup` are linted here. Drills are exposed as npm scripts (`npm run deploy:drill`, `dependency:drill`, `backup:drill`). The drills put throwaway clients under the gitignored `clients/` directory. Several scripts check configs with the container images pinned in `compose.yaml`. CI jobs such as `backup-drill` and `alert-rules` run these scripts.
- **`docs/operate/`:** script headers point to the design docs there. These are `backups.md` (one run, knobs, integrity check, restore drill), `prometheus.md#alert-routing` and `deploy-and-rollback.md#the-drill`.

## Where to start

- `deploy.sh`: the core production workflow, including how the deploy log drives rollback.
- `backup/common.sh`: the knobs and helpers behind every backup script. Read it with `docs/operate/backups.md`.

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
- `docker/backup/common.sh` — Shared library for the backup scripts. It is sourced, never run. It sets `set -euo pipefail`, defines the configuration knobs and their defaults, exports restic's environment, and provides helpers for logging, secret reading, heartbeats, job wrapping, S3 mirroring via rclone, and MongoDB dump config and log parsing. The design is documented in `docs/operate/backups.md`.
- `docker/backup/drill.sh` — An end-to-end proof of the backup system, run with plain `docker run` (no compose, no published host ports). It starts a real replica-set Mongo and a real Garage media bucket, backs them up with the backup image into a local restic repository, and checks deduplication and the restore path. It also checks that a damaged repository fails the drill, and exercises the second-machine "append-only" rclone server kit. It leaves nothing behind. Run it with `npm run backup:drill`, or in CI as the `backup-drill` job. Docs: `docs/operate/backups.md#the-restore-drill`.
- `docker/backup/entrypoint.sh` — Start script for the `backup` container service. It generates a crontab from environment variables, validates it, and then replaces itself with `supercronic` to run the scheduled jobs. The script's header comment points to `docs/operate/backups.md#the-knobs` for the design.
- `docker/backup/maintenance.sh` — Weekly repository upkeep script, run by supercronic on the `BACKUP_CHECK_SCHEDULE` schedule. It optionally prunes the restic repository to reclaim space that `forget` released, then runs `restic check` on a rotating slice of the stored data. This surfaces corrupted packs weeks before a restore would need them. A failure pings the same heartbeat red, and the next good backup turns it green again. Design notes are in `docs/operate/backups.md#integrity-check`.
- `docker/backup/restore-drill.sh` — A restore drill that proves the latest backup can actually be restored and reports how long that took (the "downtime on a bad day"). It restores into throwaway targets only and never touches a live database. It exits 0 only if every step passes. Design notes live in `docs/operate/backups.md#the-restore-drill`.
- `docker/backup/server-maintenance.sh` — Upkeep script for the backup server (the "second machine"), run by supercronic on `BACKUP_SERVER_SCHEDULE`. For every client repository on the server's local disk it runs `restic forget --prune` and `restic check --read-data-subset`. Clients can only add snapshots (the server is append-only), so this is the one place old snapshots are deleted, since it accesses the disk directly.
- `docker/boot-check.sh` — A smoke test for the production Docker image. It boots the image against a real MongoDB and checks two things a unit test can't. First, both the web entry and the worker entry start (production config validation included) and answer `/livez`. Second, the runtime user (`node`) can't write under `/app/src`, because the code is root-owned. CI and developers run the same script, so the two can't drift apart.
- `docker/dependency-drill.sh` — An end-to-end drill that shows what the app does while one of its backing services is down. It runs on the real production compose file with a throwaway client. For `database`, `cache`, `queue` and `limits` (the rate-limit Redis), one at a time, it checks `/readyz`, a read (`GET /notes`) and a write (`POST /notes`) at baseline, while the service is stopped, and after it restarts. It then checks that the note-create budget still refuses with the rate-limit store down. Unexpected behavior is reported as a FINDING for the owner to review, never auto-fixed, and the script exits 1. Run it with `npm run dependency:drill`.
- `docker/deploy-drill.sh` — End-to-end drill of `docker/deploy.sh` against the real production compose file (`compose.yaml` + `compose.production.yaml`), using a throwaway client with generated secrets under the gitignored `clients/` directory. It checks a good deploy, a refused broken deploy with auto-rollback, and a manual `--rollback`. Run it with `npm run deploy:drill`. Docs: `docs/operate/deploy-and-rollback.md#the-drill`.
- `docker/deploy-prune.sh` — Defines the two image-prune helpers used during a deploy. Per its header comment, `docker/deploy.sh` and `docker/deploy-drill.sh` source this file. Both functions touch only the current client's repositories (`boilerplate-api-<client>`, `boilerplate-backup-<client>`). This means a deploy for one client never deletes an image that another client on the same host may need for a rollback.
- `docker/deploy.sh` — Deploys one client's production compose stack, verifies it came up healthy, and automatically rolls back to the previous good image if it did not. It also supports an explicit `--rollback` mode. Every good state is recorded in a per-client deploy log, which is the only record of which image to go back to.
- `docker/drill-lib.sh` — A sourced-only shell library shared by the production-compose "drill" scripts. It builds a throwaway client directory with generated secrets and an `.env`, labels every container it starts with `crew: boilerplate`, and offers helpers to find, clean up, and verify a compose project's containers. Callers must `cd` to the repo root and set `ENGINE` (the container engine command) before sourcing it.
- `docker/e2e-media-rig.sh` — A one-shot live end-to-end rig for the S3 image path. It starts Garage as the bucket, the dev edge (Caddy) on `:3000`, and the backend on `:3001` with `NODE_MEDIA_DRIVER=s3`. It then runs the paired frontend's Cypress image specs against that stack. The compose stack proves the S3 path by itself, and this script proves it against the frontend's journeys.
- `docker/ensure-deps.sh` — A POSIX shell script that keeps `/app/node_modules` in sync with the lockfile at `/app/package.json`'s sibling lock data for the dev compose services. Compose mounts `/app/node_modules` as a volume that outlives the container, so it keeps its original install. A dependency added later would be missing until this script runs `npm ci`.
- `docker/mongo-entrypoint.sh` — A wrapper entrypoint for the MongoDB container. On first boot it creates the replica-set keyFile and the wire-TLS certificates, with the ownership mongod needs. It then hands off to the official image's own entrypoint (`docker-entrypoint.sh`, which ships inside the image). It exists as a single script instead of a one-shot sibling service. podman-compose 1.6/libpod refuses to start anything that transitively requires an already-exited container, and that broke services two levels down. With the wrapper, only `database` needs it.
- `docker/mongo-init.js` — MongoDB first-run initialization script, placed under `docker-entrypoint-initdb.d`. It creates least-privilege database users so the application and the backup container never authenticate as the instance's root account. It runs through `mongosh`, already authenticated as `MONGO_INITDB_ROOT_*`.
- `docker/mongo-rs-init.sh` — A one-shot Bash script that initiates the single-node MongoDB replica set `rs0` on the `database` service, then waits until that node is PRIMARY before exiting. It runs against the real `--replSet`-enabled mongod. A separate init script can't do this, because the entrypoint's temporary init-script standalone runs without `--replSet`, so `rs.initiate()` fails there.
- `docker/observability/alertmanager-render.sh` — A POSIX `sh` script (the image is busybox: no `envsubst`, no bash) that renders an Alertmanager config from a template using environment variables. When extra arguments are given, it then `exec`s Alertmanager on the result. It decides which notification channels are enabled, keeps secrets out of the config, and writes the secrets to separate files. Its header points to `docs/operate/prometheus.md#alert-routing` for the rationale.
- `docker/observability/alertmanager-routes-test.sh` — A POSIX shell test script that checks Alertmanager's alert routing and inhibit rules. It renders the config template for many combinations of environment variables ("knobs"). It validates each result with `amtool check-config` and asserts which receiver each alert lands on with `amtool config routes test`. It also starts a real `alertmanager` daemon to observe what gets inhibited. It runs inside the `prom/alertmanager` image, which provides `amtool`, `alertmanager` and busybox. The header comment gives the `docker run` invocation.
- `docker/observability/alertmanager.config.template.yaml` — A template for the Alertmanager configuration. `alertmanager-render.sh` renders it when the container starts. Alertmanager reads no environment variables, and the email to/from/smarthost settings have no `_file` form, so the values are filled in before the daemon starts. Every client gets the same routing.
- `docker/observability/gatus.dev.config.yaml` — Gatus configuration for the local Docker stack. It stands in for the off-host heartbeat service that production runs on another machine, so the whole alert chain can be drilled locally. It differs from the production setup only in where it sends mail (mailpit) and how fast it reacts. The production example's `/livez` and TLS checks are omitted because there is nothing to watch for them locally.
- `docker/observability/loki-rules-test.sh` — A smoke test that proves the Loki alert rules load, parse and evaluate. `promtool` can't read LogQL and `loki -verify-config` doesn't read rule files, so the script runs Loki itself. It starts a throwaway container from the image pinned in `compose.yaml`, with the production config and the rules mounted where compose mounts them. It then checks that the ruler lists the rule group as healthy. It does not check that any rule fires or what its threshold is.
- `docker/observability/loki.app.rules.yaml` — A Loki ruler rule file that alerts when any backend process logs too many error lines. It covers the API, the workers and the cron container with a single rule. It works from the container logs Alloy ships (compose profile `logs`, or `observability` locally).
- `docker/observability/loki.config.yaml` — Configuration for a single-process, local-development Loki instance. Loki needs explicit schema and storage settings even in local mode, so this file sets up filesystem-backed storage, a small query cache, and one-week retention for quick log debugging.
- `docker/observability/prometheus.config.yaml` — Prometheus configuration for the dev `observability` compose profile. It defines the host layer (Prometheus itself and Alertmanager), loads alert rules mounted under `/etc/prometheus/rules`, and pulls in app scrape jobs from files mounted under `/etc/prometheus/scrape.d`.
- `docker/observability/prometheus.infra-rules.test.yaml` — Unit tests for the alert rules in `prometheus.infra-rules.yaml`, run with `promtool test rules`. The header says CI runs it in the `alert-rules` job of `github/workflows/ci.yml`. Each alert has one firing case. The two alerts that read a counter also have a quiet case.
- `docker/observability/prometheus.infra-rules.yaml` — Prometheus alert rules about the alerting pipeline itself and the host it runs on. They use only Prometheus's, Alertmanager's and node_exporter's own metrics, never the app's. Because of that they load on every tier, with or without the app rules. Both compose files mount the file. Routing for these alerts is documented in `docs/operate/prometheus.md#alert-routing`.
- `docker/observability/prometheus.production.config.yaml` — Prometheus configuration for the production `monitoring` profile. It covers the host layer (node_exporter, Prometheus itself, Alertmanager) and loads the alert rules mounted under `/etc/prometheus/rules`. It is separate from the dev config because dev has no node_exporter to scrape.
- `docker/observability/umami-init.sh` — A one-shot POSIX shell init script for Umami (the analytics service). Umami has no environment variable for admin credentials, because it always seeds a fixed `admin` / `umami` account on first boot. This script waits for that account to exist, then overwrites its username and password with values from the environment. It also pre-creates a website with a known ID, so the stack is ready to log in to and the frontend's `data-website-id` is known up front.
- `docker/observability/validate-configs.sh` — A Bash script that validates the observability configs production runs (Loki, Alloy) and, if the `faro` profile exists, the Faro Alloy config and its nginx proxy snippet. Each config is checked with the container image the repository pins. This keeps an image version bump and a config the new version rejects from landing separately. Dev-only configs are skipped because a bad one fails at once on `compose up`.
- `docker/proxy/validate-configs.sh` — A Bash script that validates the repository's proxy config snippets (nginx and Caddy) by running each tool's own check inside the container images the repository pins. This means an image version bump and a snippet that the new version rejects can't land separately. Run it with `bash docker/proxy/validate-configs.sh`. It needs a container engine (`docker` or the podman shim).

---
[[target-repo_INDEX|← target-repo index]]
