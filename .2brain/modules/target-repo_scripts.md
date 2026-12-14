---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: scripts/
files: 35
updated: 2026-12-14T09:37:26.722881+00:00
---

# scripts/

## Purpose

`scripts/` holds the repo's command-line tooling. It covers one-shot database and ops scripts, the scheduled-job runner, artifact regeneration and pre-commit freshness checks, and project-local ESLint rules. It also has the pairing scripts that keep this backend's shared files in sync with the paired frontend checkout, first-run setup, and a few shared helpers. Most of it runs through `npm run` entries, either directly or via the `tool` and `job` runners.

## Key parts

- **Runners and script plumbing**
  - `run-script.ts` wraps one-shot scripts, including every crontab line. It gives them a non-zero exit code on failure, cleanup, logged errors and a recorded job outcome.
  - `fail-script.ts` is a import-free last-resort rejection handler, safe for docs generators.
  - `cli.ts` parses `--flag value` and `--flag=value` leniently.
  - `tool.ts` runs the one-file operator scripts (`npm run tool -- <name>`) and lists them when no name or an unknown name is given.
- **`db/`**
  - `sync-indexes.ts` (`npm run db:sync`) and `index-sync.ts` reconcile MongoDB indexes with those declared in each module's `model.ts`. They only add indexes unless asked to prune. This is the repo's whole schema-migration mechanism.
  - `sync-media.ts` readies the media bucket and uploads fixture images.
  - `cache-clear.ts` deletes this app's cached API responses from Redis.
- **`ops/`**
  - `run-job.ts` (`npm run job <name>`) is the single runner for scheduled jobs, and `prepare-job.ts` holds the shared boot and execution pieces.
  - `check-config.ts` validates the environment and exits.
  - `reencrypt.ts` moves stored secrets onto the newest key of their ring after a key rotation.
- **Generated artifacts and hooks**
  - `regenerate-artifacts.ts` (`npm run regenerate`) rebuilds all generated artifacts in a fixed order. `--check` and `--install` back `npm run check` and `postinstall`.
  - `prune-stray-generated.ts` removes gitignored `*.generated.ts` files this tier wouldn't write.
  - `hooks/check-generated-fresh.ts` and `hooks/stale-generated-files.ts` refuse a commit when committed generated files are stale. They regenerate from the exported index, not the working tree.
- **`eslint/`** is the project-local ESLint plugin, with `index.ts` as the rule table. The rules enforce repo conventions:
  - barrel re-exports (`barrel-allowed-sources.ts`);
  - persistence staying behind the repository (`no-persistence-imports.ts`);
  - controller promise chains ending in `.catch()`;
  - no hardcoded user-facing error text;
  - nesting depth counted through closures;
  - no stale `.ts`/`.tsx` file references in comments.
- **`pairing/`** keeps this repo and the paired frontend consistent:
  - `spec-identity.ts` and `check-spec-identity.ts` check that shared files are byte-identical.
  - `sync-to-frontend.ts` copies backend-owned shared files across and regenerates the frontend clients.
  - `paired-frontend-path.ts` and `linked-worktree.ts` locate the frontend checkout and guard writes from linked worktrees.
  - `audit-twin.ts` checks the audit rule files match the sibling repo.
- **`setup/`** backs `npm run setup`. It creates `.env` from `.env-example` and fills placeholder secrets. `required-keys.ts` derives the fillable keys from the boot gate's config slices.
- **Shared helpers:** `modules-on-disk.ts` is the single source of truth for where modules live, and `git-base.ts` provides a sanitized git environment and a `mergeBase` resolver.
- **`security/pending-updates.sh`** maintains a "Pending updates" GitHub issue listing open Dependabot PRs and version pins Dependabot can't see.

## How it connects

- Subfolders `scripts/audit/`, `contracts/`, `docs/`, `mutation/`, `scaffold/` and `testing/` are sibling tooling areas in the dependency graph. The regeneration, hook and pairing scripts here orchestrate generators that cover contracts, docs tables and audit rules. For example, `pairing/audit-twin.ts` checks `scripts/audit/RULES.md` and `check-clean.ts`.
- Scripts in `db/` and `ops/` run against the app's runtime, config, persistence and adapters (`src/infrastructure/*`). They use the shared logger, config and Mongoose and, as `sync-media.ts` does, the media bucket.
- Index sync reads indexes declared on each module's `model.ts` under `src/`. `modules-on-disk.ts` walks `src/modules` for the build scripts.
- `scenarios/` is connected through `scenario:apply`, which calls `db/cache-clear.ts`.
- Repo-root files tie in as follows: `docker/crontab` is generated from the same job declarations that `run-job.ts` looks up. `.husky/pre-commit` runs `check:generated`, and `eslint.config.ts` registers `eslint/index.ts`.

## Where to start

- `regenerate-artifacts.ts` shows the fixed build order and how generated files, docs and the frontend handoff fit together.
- `run-script.ts`, then `ops/run-job.ts`, show how every one-shot script and scheduled job boots, fails and reports.

## Connected modules
```mermaid
flowchart LR
    m_scripts["scripts/"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts_audit["scripts/audit/<br/>30 files"]
    m_scripts_contracts["scripts/contracts/<br/>45 files"]
    m_scripts_docs["scripts/docs/<br/>19 files"]
    m_scripts_mutation["scripts/mutation/<br/>14 files"]
    m_scripts_scaffold["scripts/scaffold/<br/>10 files"]
    m_scripts_testing["scripts/testing/<br/>9 files"]
    m_src["src/<br/>21 files"]
    m_src_app["src/app/<br/>16 files"]
    m_src_infrastructure["src/infrastructure/<br/>22 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>19 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_scripts --- m_scenarios
    m_scripts --- m_scripts_audit
    m_scripts --- m_scripts_contracts
    m_scripts --- m_scripts_docs
    m_scripts --- m_scripts_mutation
    m_scripts --- m_scripts_scaffold
    m_scripts --- m_scripts_testing
    m_scripts --- m_src
    m_scripts --- m_src_app
    m_scripts --- m_src_infrastructure
    m_scripts --- m_src_infrastructure_adapters
    m_scripts --- m_src_infrastructure_config
    m_scripts --- m_src_infrastructure_persistence
    m_scripts --- m_src_infrastructure_runtime
    m_scripts --- m_src_kernel
    style m_scripts stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scenarios|scenarios/]] · [[target-repo_scripts_audit|scripts/audit/]] · [[target-repo_scripts_contracts|scripts/contracts/]] · [[target-repo_scripts_docs|scripts/docs/]] · [[target-repo_scripts_mutation|scripts/mutation/]] · [[target-repo_scripts_scaffold|scripts/scaffold/]] · [[target-repo_scripts_testing|scripts/testing/]] · [[target-repo_src|src/]] · [[target-repo_src_app|src/app/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_config|src/infrastructure/config/]] · [[target-repo_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[target-repo_src_infrastructure_runtime|src/infrastructure/runtime/]] · … and 1 more

## Files
- `scripts/cli.ts` — Small command-line helper for scripts. It reads `--flag value` and `--flag=value` arguments through `node:util`'s `parseArgs`, so individual scripts don't need their own `indexOf`/`startsWith` parsing. Parsing is lenient (`strict: false`): unknown flags and positionals are ignored, which matches how `npm run x -- --flag` passes extra flags that npm itself adds.
- `scripts/db/cache-clear.ts` — A manual CLI script that deletes every cached API response belonging to this app from Redis. The API invalidates its own cache on writes, but writes that bypass it (`scenario:apply`, one-off scripts under `ops/`, a `mongosh` session) leave stale answers being served until TTL expiry. `scenario:apply` calls this automatically. Run it by hand after any manual database surgery.
- `scripts/db/index-sync.ts` — Reconciles the database's MongoDB indexes with the indexes declared by module schemas. This is the repo's entire "schema migration" mechanism. It re-applies a desired state on every deploy, with no changelog or versioning. It adds missing indexes and never drops undeclared ones unless the caller asks to prune, so an older release cannot delete a newer release's indexes. It is split from `sync-indexes.ts` so tests can drive the reconciliation, because that file opens a connection and runs on import.
- `scripts/db/sync-indexes.ts` — CLI script behind `npm run db:sync`. It reconciles the database's indexes with those declared on each module's `model.ts`. It is idempotent, so it can run on every boot or deploy. By default it only adds indexes and never drops them unexpectedly, so an older release run after a rollback cannot delete a newer release's indexes.
- `scripts/db/sync-media.ts` — A deploy-time setup script (`npm run db:sync-media`) that makes the media bucket ready to serve. It enables the bucket's website endpoint and uploads the committed fixture images (`public/images/seed/` and `public/images/system/`) that the bucket lacks. With `NODE_MEDIA_DRIVER=s3`, `/images/*` is served from the bucket, so a fresh bucket would otherwise return 404 for seeded products and the pending placeholder. A second run only checks. It is meant to run before `app` starts: compose's `setup` service, `k8s/base/setup.yaml`, and the development stack's `db:bootstrap`.
- `scripts/eslint/barrel-allowed-sources.ts` — A custom ESLint rule (`barrelAllowedSources`) that restricts what a module's barrel (`index.ts`) may re-export. A barrel may publish services, domain rules, events and emails as values, and the model and presenter(s) as types only. Repositories, the model's runtime value, presenter functions and wiring files are never allowed, in any export form. The rule enforces the "published language" barrel rule from `docs/understand/strategic-ddd.md` §5.
- `scripts/eslint/comment-links.ts` — Defines a custom ESLint rule, `commentLinks`, that flags stale `.ts`/`.tsx` file references inside comments. A comment citing a file that no longer exists is reported, so renamed or removed files don't leave comments pointing at nothing. Because comments aren't in the AST, the rule scans the token stream's comments (`getAllComments()`).
- `scripts/eslint/controller-chain-must-catch.ts` — Defines a custom ESLint rule, `controllerChainMustCatch`, that requires a promise chain started in a controller to end in `.catch()`. The global handler in `app.ts` is only a safety net: it can answer a misleading status (e.g. a bad request reported as 500), and it cannot clean up after a failure (e.g. an orphaned upload) or record a domain metric.
- `scripts/eslint/index.ts` — Entry point for this repo's project-local ESLint plugin. It aggregates the individual rule implementations into a single rule table that `eslint.config.ts` registers. The rules live in-repo rather than in a published plugin because they encode this repo's conventions and have a single consumer. Each rule has its own file so it can be unit-tested with `RuleTester` (`tests/unit/scripts/eslint/`).
- `scripts/eslint/max-depth-through-closures.ts` — A custom ESLint rule, `maxDepthThroughClosures`, that limits block nesting while counting *through* callbacks. ESLint's built-in `max-depth` resets to zero inside every function, so a `.then` callback or an arrow passed to `.map` hides the depth a reader still carries. This rule keeps counting across those closures. Its definition is meant to match the PHP twin's `MaxNestingDepthRule` line for line.
- `scripts/eslint/no-hardcoded-user-text.ts` — A custom ESLint rule that forbids hardcoded user-facing copy in error responses. The text a user reads comes from the `errors` argument of `rejectResponse` and `generateReject`, because the envelope's own `message` is derived from the status by `resolveErrorMessage` and cannot be passed. The rule ensures that text comes from a dictionary (`t(…)`) rather than a literal at the call site.
- `scripts/eslint/no-persistence-imports.ts` — Defines a custom ESLint rule, `noPersistenceImports`, that enforces "persistence stays behind the repository." A collection's `repository.ts` is its single door to storage. Any other file that imports a model or repository handle is treated as a second door and reported.
- `scripts/fail-script.ts` — Provides `failScript`, a last-resort handler for a script's top-level promise rejection: it logs that the script failed and sets a non-zero exit code. It lives in its own import-free file so that docs generators can use it without pulling in the logger, config, or Mongoose that `run-script.ts` loads.
- `scripts/git-base.ts` — Shared helpers for repo scripts that shell out to `git`. It provides a sanitized environment for nested `git` calls (so a hook's `GIT_*` variables can't redirect them) and a `mergeBase` resolver that picks the comparison base for "what would ship" diffs and checks.
- `scripts/hooks/check-generated-fresh.ts` — Pre-commit check (`npm run check:generated`, run by `.husky/pre-commit`) that refuses a commit when committed generated files are stale. It only checks: it never stages files and never writes into the working tree. It covers whatever `regenerate` writes that isn't gitignored: the shared-rules schemas, the `*.generated.yaml` files under `shared/`, `docker/crontab`, the tables in `docs/` and, on a tier with the `observability` module, the alert-rule files.
- `scripts/hooks/stale-generated-files.ts` — Determines which committed files a regeneration would change. It is the core of the pre-commit hook's "refuse a stale generated file" check. It works from what is being committed, not from the working tree. It exports the index to a scratch folder, regenerates there, and diffs the result. Unsaved peer edits or files regenerated on disk but never staged therefore cannot make a stale commit look fresh. The approach follows the same shape as Kubernetes' `verify-generated.sh`.
- `scripts/modules-on-disk.ts` — Single source of truth for where the repo and its modules live on disk. Build scripts that need "each module that ships X" (a contract fragment, a probe list, a descriptor) call this file instead of each walking `src/modules` in their own way.
- `scripts/ops/check-config.ts` — A tiny ops script (`npm run tool -- config:check`) that validates the environment configuration and exits. It opens no connections and does no work. It exists because the `cron` container's healthcheck only sees that supercronic is alive, while each job judges configuration on its own. Without this check, a broken `.env` would look like a healthy container whose every job fails. Run before supercronic, it makes the container fail to start instead.
- `scripts/ops/prepare-job.ts` — Holds the two shared pieces of a scheduled job's lifecycle: what gets installed before the job runs (`prepareJob`) and how the work itself executes afterward (`runJobWork`). `run-job.ts` and the tests that drive a job through the runner's own path both use it. Every job boots the way the app does, with no per-job opt-in, so a mail built in cron reads like one built in the web process.
- `scripts/ops/reencrypt.ts` — A manually run ops script (`npm run tool -- reencrypt`) that re-encrypts every stored secret onto the newest key of its ring. A key rotation prepends a new key and keeps the old one so existing rows still decrypt, but nothing else moves those rows, so the old key can't be dropped until this runs. Run it after the rotation deploy, then remove the old key entry.
- `scripts/ops/run-job.ts` — The single runner for every scheduled job, invoked as `npm run job <name>` (e.g. `npm run job reap:orders`). It looks up the named job declaration, connects, boots like the app, runs the job (under its lease, if it has one), and records the outcome for `/observability/health`. It is meant to be run from cron (`docker/crontab`, generated from the same declarations), never on boot. With no name or an unknown name, it exits non-zero and lists the known jobs.
- `scripts/pairing/audit-twin.ts` — Checks that `scripts/audit/RULES.md` and `scripts/audit/check-clean.ts` are identical in this repo and its sibling checkout, so an audit rule changed on one side cannot silently fork. It is deliberately a separate file rather than a `SHARED_FILES` entry, because that list covers files this repo produces and copies across, whereas these two are authored on either side. The frontend carries a byte-identical copy of this file.
- `scripts/pairing/check-spec-identity.ts` — CLI entry point for the cross-repo contract check (`npm run check`). It compares the files this repo shares with its paired frontend checkout and fails if they have drifted. It runs in `ci.yml` (which checks the sibling out and passes `FRONTEND_PATH`) and in `npm run complete`. The frontend runs the mirror image against `BACKEND_PATH`.
- `scripts/pairing/linked-worktree.ts` — Detects whether a checkout is a linked `git worktree` (as opposed to a repository's main working tree), and uses that to decide whether a write from one checkout into another should be refused. It exists so `sync:frontend` can enforce that frontend main only takes a contract from backend main.
- `scripts/pairing/paired-frontend-path.ts` — Single source of truth for locating the paired frontend checkout (a sibling repo of this backend). Every pairing script resolves the frontend through this file so they all agree on which checkout is meant, regardless of whether `.env` was loaded by `npm run` (it isn't).
- `scripts/pairing/spec-identity.ts` — Implements the cross-repo contract check. A set of files (specs, TLS pair, generated YAML) must be byte-for-byte identical in this backend repo and the paired frontend. A one-line edit on one side would silently fork what both sides' codegen believes they share, and a forked spec is still a valid spec, so neither CI would notice. The check tests IDENTITY (sha256 equality), not semantic equivalence.
- `scripts/pairing/sync-to-frontend.ts` — Run via `npm run sync:frontend`. Copies every backend-owned shared file (listed in `SHARED_FILES`) into the paired frontend checkout, then regenerates the frontend's typed clients so both repos stay consistent. The backend owns these files, so the frontend's copy is purely an output and may be overwritten.
- `scripts/prune-stray-generated.ts` — Removes gitignored `*.generated.ts` files that this tier's generators would not write. A working slot that previously visited another branch keeps that branch's gitignored generated output, which breaks `tsc`. This script cleans those leftovers. Tracked files are never touched.
- `scripts/regenerate-artifacts.ts` — Single entry point (`npm run regenerate`) that rebuilds every generated artifact in a fixed order, then hands backend-owned files to the paired frontend repo. It is a script rather than a `&&` chain because the step order is non-obvious. For example, `api.generated/` must exist before anything importing module code runs. It also backs `npm run check` (via `--check`) and `postinstall` (via `--install`).
- `scripts/run-script.ts` — Entry-point wrapper for the one-shot scripts in `scripts/db/` and `scripts/ops/`, including every crontab line in `docker/crontab`. It gives scripts a non-zero exit code on failure, cleanup on both success and failure paths, a readable error logged through the shared logger, and a recorded job outcome that `GET /observability/health` and `job_last_success_timestamp_seconds` can see.
- `scripts/security/pending-updates.sh` — Maintains a single GitHub issue titled "Pending updates" that lists the open Dependabot pull requests of the backend and frontend repositories, plus version-pinned binaries that have a newer upstream release. Dependabot cannot see pins in an `ARG`, a workflow `env:` entry or a shell variable, and it does not read workflow `container:` images, so this script covers those gaps. It needs only `gh`, with no npm install.
- `scripts/setup/environment-file.ts` — Pure, text-level helpers for editing a dotenv file during setup: it fills only lines that still read exactly `KEY=<placeholder>` with a generated secret. It does no filesystem access. Reading, writing (temp file + rename, mode 0600) and copying `.env-example` on first run belong to `scripts/setup/index.ts`.
- `scripts/setup/index.ts` — Entry point for `npm run setup`. Takes a fresh clone to a usable `.env` in one command: it creates `.env` from `.env-example` if missing, then fills every still-placeholder secret with a freshly generated random value. It prints only key names, never values.
- `scripts/setup/required-keys.ts` — Computes the list of environment variables that `npm run setup` is allowed to fill in. It reads the boot gate's own config slices instead of keeping a separate list, so a newly added module's secret is covered automatically.
- `scripts/tool.ts` — The single runner for the one-file operator scripts, invoked as `npm run tool -- <name> [args]` (e.g. `npm run tool -- config:check`). With no name it lists the available tools, each with the first prose line of its file's header. An unknown name prints the same list and exits non-zero.

---
[[target-repo_INDEX|← target-repo index]]
