---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: scripts/
files: 22
updated: 2026-12-29T05:29:56.006707+00:00
---

# scripts/

## Purpose

`scripts/` holds the repo's command-line tooling: one-shot operator and deploy scripts, the scheduled-job runner, code and artifact generation, pre-commit freshness checks, first-run setup, and a security-reporting script. Most of it is reached through `npm run` entries (`regenerate`, `db:sync`, `db:sync-media`, `job`, `tool`, `setup`, `check:generated`). Several concerns have their own subdirectories (`audit/`, `contracts/`, `docs/`, `eslint/`, `mutation/`, `pairing/`, `scaffold/`, `testing/`), which have separate pages.

## Key parts

- **Script plumbing**
  - `run-script.ts` wraps the one-shot scripts in `db/` and `ops/`. It sets a non-zero exit code on failure, cleans up, logs the error and records a job outcome. Every crontab line goes through it.
  - `fail-script.ts` is a last-resort handler for top-level rejections. It is import-free so that docs generators can use it.
  - `cli.ts` parses `--flag value` and `--flag=value` leniently with `parseArgs`.
  - `modules-on-disk.ts` is the one place where build steps ask where the repo and its modules live.
  - `git-base.ts` supplies a sanitized git environment and a `mergeBase` resolver for scripts that diff against a base ref.
- **Database (`db/`)**
  - `index-sync.ts` holds the index reconciliation logic. It is the repo's whole schema-migration mechanism and by default only adds indexes.
  - `sync-indexes.ts` is the `npm run db:sync` entry point. It runs on import.
  - `sync-media.ts` prepares the media bucket (`npm run db:sync-media`) by enabling the website endpoint and uploading fixture images.
  - `cache-clear.ts` deletes this app's cached API responses from Redis after writes that bypass the API.
- **Operations (`ops/`, `tool.ts`)**
  - `tool.ts` runs one-file operator scripts as `npm run tool -- <name>`. It lists the tools if the name is missing or unknown.
  - `check-config.ts` validates configuration and exits, so a broken `.env` stops the `cron` container from starting.
  - `reencrypt.ts` moves stored secrets onto the newest key after a key rotation.
  - `run-job.ts` is the single runner for scheduled jobs (`npm run job <name>`). It connects, boots like the app, runs the job under its lease if it has one, and records the outcome for `/observability/health`.
  - `prepare-job.ts` holds the shared job lifecycle (`prepareJob`, `runJobWork`). `run-job.ts` and the tests use it.
- **Generation and freshness**
  - `regenerate-artifacts.ts` is behind `npm run regenerate`. It runs the generators in a fixed order and hands the results to the paired frontend repo.
  - `prune-stray-generated.ts` removes gitignored `*.generated.ts` files that this tier's generators would not write.
  - `hooks/check-generated-fresh.ts` is the check-only pre-commit step (`npm run check:generated`). It refuses a commit when committed generated files are stale.
  - `hooks/stale-generated-files.ts` is the core of that check. It regenerates from an export of the git index into a scratch folder and diffs the result.
- **Setup (`setup/`)**
  - `index.ts` is behind `npm run setup`. It creates `.env` from `.env-example` and fills placeholder secrets.
  - `environment-file.ts` has the pure text-level editing helpers.
  - `required-keys.ts` derives the fillable keys from the boot gate's config rules.
- **Security (`security/`)**
  - `pending-updates.sh` keeps one "Pending updates" GitHub issue current. It covers critical image vulnerabilities, open Dependabot PRs and outdated version-pinned binaries, and needs only `gh`.

## How it connects

- **`src/infrastructure/config/`**: `ops/check-config.ts` validates the environment configuration. `setup/required-keys.ts` derives its key list from the boot gate's config rules.
- **`src/infrastructure/persistence/`, `src/kernel/` and the modules under `src/`**: `db/index-sync.ts` reconciles indexes against the indexes declared in each module's `model.ts`. `modules-on-disk.ts` lets build steps find modules that ship a given contract fragment, probe list or descriptor.
- **`src/infrastructure/observability/` and `src/infrastructure/runtime/`**: `run-script.ts` uses the shared logger and records job outcomes. `run-job.ts` records outcomes for `/observability/health`. Jobs boot the same way the app does.
- **`src/infrastructure/adapters/`**: `db/cache-clear.ts` clears Redis cache entries and `db/sync-media.ts` prepares the S3-backed media bucket. This is inferred from what the scripts operate on.
- **`src/infrastructure/security/`**: `ops/reencrypt.ts` re-encrypts stored secrets onto the newest key of their key ring. This is inferred from what the script does.
- **Sibling `scripts/` subdirectories**: `regenerate-artifacts.ts` and the freshness hooks drive generation of contract bundles, docs tables and similar artifacts. `docs/` generators reuse `fail-script.ts`.
- **Repository root**: the scripts are wired into `package.json`, `docker/crontab`, `.husky/pre-commit`, `k8s/base/setup.yaml`, compose's `setup` service, and the paired frontend repo.

## Where to start

- `regenerate-artifacts.ts`: it shows the ordered chain of generation steps and why the order matters.
- `run-script.ts` and `ops/run-job.ts`: they show how scripts and scheduled jobs are run and how failures are recorded.

## Connected modules
```mermaid
flowchart LR
    m_scripts["scripts/"]
    m_scripts_audit["scripts/audit/<br/>27 files"]
    m_scripts_contracts["scripts/contracts/<br/>47 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_scripts_eslint["scripts/eslint/<br/>7 files"]
    m_scripts_mutation["scripts/mutation/<br/>14 files"]
    m_scripts_pairing["scripts/pairing/<br/>6 files"]
    m_scripts_scaffold["scripts/scaffold/<br/>10 files"]
    m_scripts_testing["scripts/testing/<br/>10 files"]
    m_src["src/<br/>10 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_scripts --- m_scripts_audit
    m_scripts --- m_scripts_contracts
    m_scripts --- m_scripts_docs
    m_scripts --- m_scripts_eslint
    m_scripts --- m_scripts_mutation
    m_scripts --- m_scripts_pairing
    m_scripts --- m_scripts_scaffold
    m_scripts --- m_scripts_testing
    m_scripts --- m_src
    m_scripts --- m_src_app
    m_scripts --- m_src_infrastructure_adapters
    m_scripts --- m_src_infrastructure_config
    m_scripts --- m_src_infrastructure_observability
    m_scripts --- m_src_infrastructure_persistence
    m_scripts --- m_src_infrastructure_runtime
    style m_scripts stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts_audit|scripts/audit/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_scripts_eslint|scripts/eslint/]] · [[boilerplate-node-backend_scripts_mutation|scripts/mutation/]] · [[boilerplate-node-backend_scripts_pairing|scripts/pairing/]] · [[boilerplate-node-backend_scripts_scaffold|scripts/scaffold/]] · [[boilerplate-node-backend_scripts_testing|scripts/testing/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · … and 3 more

## Files
- `scripts/cli.ts` — Small command-line helper for scripts. It reads `--flag value` and `--flag=value` arguments through `node:util`'s `parseArgs`, so individual scripts don't need their own `indexOf`/`startsWith` parsing. Parsing is lenient (`strict: false`): unknown flags and positionals are ignored, which matches how `npm run x -- --flag` passes extra flags that npm itself adds.
- `scripts/db/cache-clear.ts` — A manual CLI script that deletes every cached API response belonging to this app from Redis. The API invalidates its own cache on writes, but writes that bypass it (`scenario:apply`, one-off scripts under `ops/`, a `mongosh` session) leave stale answers being served until TTL expiry. `scenario:apply` calls this automatically. Run it by hand after any manual database surgery.
- `scripts/db/index-sync.ts` — Reconciles the database's MongoDB indexes with the indexes declared by module schemas. This is the repo's entire "schema migration" mechanism. It re-applies a desired state on every deploy, with no changelog or versioning. It adds missing indexes and never drops undeclared ones unless the caller asks to prune, so an older release cannot delete a newer release's indexes. It is split from `sync-indexes.ts` so tests can drive the reconciliation, because that file opens a connection and runs on import.
- `scripts/db/sync-indexes.ts` — CLI entry point for `npm run db:sync`. It reconciles the database's indexes with the ones declared on each module's `model.ts`. It is idempotent, so it can run on every boot or deploy. By default it only adds indexes and never drops them unexpectedly. This means an older release run after a rollback can't delete a newer release's indexes.
- `scripts/db/sync-media.ts` — Deploy-time setup script (`npm run db:sync-media`) that makes the media bucket ready to serve. It enables the bucket's website endpoint and uploads the committed fixture images (`public/images/seed/` and `public/images/system/`) that the bucket lacks. This is needed because with `NODE_MEDIA_DRIVER=s3`, `/images/*` is served from the bucket, so a fresh bucket would return 404 for seeded products and the pending placeholder. It runs before `app` starts: in compose's `setup` service, `k8s/base/setup.yaml`, and the development stack's `db:bootstrap`.
- `scripts/fail-script.ts` — Provides `failScript`, a last-resort handler for a script's top-level promise rejection: it logs that the script failed and sets a non-zero exit code. It lives in its own import-free file so that docs generators can use it without pulling in the logger, config, or Mongoose that `run-script.ts` loads.
- `scripts/git-base.ts` — Shared git helpers for repo scripts that compare the current work against a base ref. It supplies a sanitized environment for nested `git` calls and a `mergeBase` resolver that finds the common ancestor of `HEAD` and a base ref, so diffs cover only what would actually ship. It handles the case where the default `origin/main` is missing in a clone.
- `scripts/hooks/check-generated-fresh.ts` — A check-only script (`npm run check:generated`, run by `.husky/pre-commit`) that refuses a commit when committed generated files are stale. It never stages files and never writes into the working tree. It covers whatever `regenerate` writes that isn't gitignored: the shared-rules schemas, `shared/authorization-keys.generated.yaml`, the `shared/rules/*.generated.yaml` files (authorization-roles, frontend-links, cookies), `shared/scenarios/personas.generated.yaml`, `docker/crontab`, the tables inside `docs/`, and the alert-rule files on a tier that has the `observability` module.
- `scripts/hooks/stale-generated-files.ts` — Determines which committed files a regeneration would change. It is the core of the pre-commit hook's "refuse a stale generated file" check. It works from what is being committed rather than the working tree. It exports the git index to a scratch folder, regenerates there, and diffs the result. Unsaved edits or unstaged regenerated files therefore can't make a stale commit look fresh. The approach follows the same shape as Kubernetes' `verify-generated.sh`, an external script.
- `scripts/modules-on-disk.ts` — Single place where build scripts ask where the repo and its modules live on disk. Any build step that needs "each module that ships X" (a contract fragment, a probe list, a descriptor) calls this file instead of walking `src/modules` its own way.
- `scripts/ops/check-config.ts` — A tiny ops script (`npm run tool -- config:check`) that validates the environment configuration and exits. It opens no connections and does no work. It exists because the `cron` container's healthcheck only sees that supercronic is alive, while each job judges configuration on its own. Without this check, a broken `.env` would look like a healthy container whose every job fails. Run before supercronic, it makes the container fail to start instead.
- `scripts/ops/prepare-job.ts` — Holds the two shared pieces of a scheduled job's lifecycle: what gets installed before the job runs (`prepareJob`) and how the work itself executes afterward (`runJobWork`). `run-job.ts` and the tests that drive a job through the runner's own path both use it. Every job boots the way the app does, with no per-job opt-in, so a mail built in cron reads like one built in the web process.
- `scripts/ops/reencrypt.ts` — A manually run ops script (`npm run tool -- reencrypt`) that re-encrypts every stored secret onto the newest key of its key ring. A key rotation prepends a new key and keeps the old one so existing rows still decrypt, but nothing else migrates those rows. Without this script the old key can never be dropped. Run it after the rotation deploy, then remove the old key entry.
- `scripts/ops/run-job.ts` — The single runner for every scheduled job, invoked as `npm run job <name>` (for example `npm run job reap:orders`). It looks up the named job declaration, connects, boots like the app, runs the job (under its lease, if it has one) and records the outcome for `/observability/health`. It is meant to be run from cron (`docker/crontab`, generated from the same declarations), never on boot. With no name or an unknown name, it prints the known jobs and exits non-zero.
- `scripts/prune-stray-generated.ts` — Removes gitignored `*.generated.ts` files that this tier's generators would not write. A working slot that previously visited another branch keeps that branch's gitignored generated output, which breaks `tsc`. This script cleans those leftovers. Tracked files are never touched.
- `scripts/regenerate-artifacts.ts` — The single entry point behind `npm run regenerate`. It rebuilds every generated artifact (module registries, contract bundles, `api.generated/`, docs tables, crontab) by running an ordered chain of commands. The order is encoded in a script rather than a `&&` chain because the dependencies are non-obvious. For example, the app's own models import `@api/schemas.zod`, so `api.generated/` must exist before anything that imports module code runs. The script also hands the results to the paired frontend repo.
- `scripts/run-script.ts` — Entry-point wrapper for the one-shot scripts in `scripts/db/` and `scripts/ops/`. It gives them a non-zero exit code on failure, cleanup on the failure path, a readable error logged through the shared logger, and a recorded job outcome that health checks and metrics can see. Every crontab line (`docker/crontab`) goes through it.
- `scripts/security/pending-updates.sh` — Keeps a single "Pending updates" GitHub issue current. It collects three kinds of pending work: critical vulnerabilities in third-party images, open Dependabot pull requests from the backend and frontend repos, and version-pinned binaries that have a newer upstream release. Dependabot can't see pins in an `ARG`, an `env:` entry or a shell variable, and it doesn't read workflow `container:` images, so this script covers those gaps. It needs only `gh`, with no npm install, because the workflow that runs it holds `issues: write`.
- `scripts/setup/environment-file.ts` — Pure, text-level helpers for editing a dotenv file during setup: it fills only lines that still read exactly `KEY=<placeholder>` with a generated secret. It does no filesystem access. Reading, writing (temp file + rename, mode 0600) and copying `.env-example` on first run belong to `scripts/setup/index.ts`.
- `scripts/setup/index.ts` — Executable script behind `npm run setup` (B11b). It takes a fresh clone to a usable `.env` in one command. It creates `.env` from `.env-example` if none exists, then replaces placeholder secrets with freshly generated values. It prints only key names, never values.
- `scripts/setup/required-keys.ts` — Computes the list of environment variables that `npm run setup` is allowed to fill in. It derives the list from the boot gate's own config rules instead of keeping a second hand-maintained list. A new module's secret is covered automatically once its presence rule sets `minBytes`.
- `scripts/tool.ts` — The single runner for one-file operator scripts, invoked as `npm run tool -- <name> [args]` (e.g. `npm run tool -- config:check`). It maps a tool name to a script file, strips its own name from `process.argv`, and imports the script, which does its work on import. With no name it lists the available tools. With an unknown name it prints the same list and exits 1.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
