---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: scripts/
files: 40
updated: 2026-12-19T04:53:24.822941+00:00
---

# scripts/

## Purpose

`scripts/` holds the repo's command-line tooling: CI checks, database and ops one-shots, scheduled-job runners, generated-artifact management, the pairing logic with the sibling frontend repo, first-run setup, and the project-local ESLint rules. Most files are reached through `npm run` entries (`check:*`, `db:*`, `regenerate`, `sync:frontend`, `setup`, `job`, `tool`) or from cron, hooks and CI workflows.

## Key parts

- **`ci/`**: checks that run in CI or locally.
  - `check-workflows.mts` validates GitHub workflows with `@actions/workflow-parser`.
  - `known-until.ts` enforces written-down revisit dates. It warns 14 days ahead and fails once a date has passed.
  - `schedule-watchdog.ts` reports scheduled workflows that GitHub has silently disabled.
  - `timeout-headroom.ts` compares job durations with `timeout-minutes` caps.
  - `unpushed.ts` warns about commits that have sat unpushed for more than a day.
- **`db/`**: database setup and maintenance.
  - `index-sync.ts` holds the reconciliation logic. It is the repo's whole "schema migration" mechanism, and it adds indexes without dropping undeclared ones unless asked to prune.
  - `sync-indexes.ts` is the CLI behind `npm run db:sync`.
  - `sync-media.ts` prepares the media bucket and uploads the fixture images.
  - `cache-clear.ts` clears this app's cached API responses from Redis.
- **`ops/`, `run-script.ts`, `tool.ts`**: runtime entry points.
  - `run-job.ts` is the single runner for scheduled jobs (`npm run job <name>`). `prepare-job.ts` holds the shared boot and execution steps for it.
  - `tool.ts` runs the one-file operator tools. `check-config.ts` and `reencrypt.ts` are two of them.
  - `run-script.ts` wraps one-shot scripts with exit codes, cleanup and job-outcome recording. `fail-script.ts` is its import-free last-resort fallback.
- **Generated artifacts**:
  - `regenerate-artifacts.ts` is the ordered chain behind `npm run regenerate`.
  - `prune-stray-generated.ts` removes leftover gitignored `*.generated.ts` files.
  - `hooks/check-generated-fresh.ts` and `hooks/stale-generated-files.ts` back the pre-commit freshness check. They regenerate from an export of the git index, not the working tree.
- **`pairing/`**: keeps this repo and the frontend in sync.
  - `spec-identity.ts` and `check-spec-identity.ts` check that shared files are byte-identical.
  - `sync-to-frontend.ts` copies backend-owned files across and runs the frontend's `regenerate`.
  - `paired-frontend-path.ts` locates the sibling checkout.
  - `linked-worktree.ts` detects linked git worktrees so writes into another checkout can be refused.
  - `audit-twin.ts` checks the shared audit files.
- **`eslint/`**: the project-local ESLint plugin. `index.ts` aggregates the rules, and each rule has its own file so it can be unit-tested with `RuleTester`. The rules cover barrel exports, stale file links in comments, controller promise chains that must end in `.catch()`, nesting depth counted through closures, hardcoded user-facing text, and persistence imports.
- **`setup/`**: `npm run setup` creates `.env` from `.env-example` and fills placeholder secrets. `required-keys.ts` derives the fillable keys from the boot gate's config, and `environment-file.ts` does the text edits.
- **Shared helpers**: `cli.ts` (lenient flag parsing), `git-base.ts` (sanitized `git` environment and merge-base resolution), `modules-on-disk.ts` (where modules live on disk).
- **`security/pending-updates.sh`**: keeps the "Pending updates" issue current. It lists open Dependabot PRs and outdated pinned binaries.

## How it connects

- Scripts that boot the app (`run-job.ts`, `run-script.ts`, `db/*`, `ops/*`) reuse the app's logger, config, persistence and runtime. That is why `fail-script.ts` is import-free: docs generators can then use it without loading those modules. These link to `src/app/`, `src/infrastructure/` (`config`, `persistence`, `runtime`, `adapters`) and `src/kernel/`.
- `index-sync.ts` and `sync-indexes.ts` reconcile indexes against what each module's `model.ts` declares under `src/`. `modules-on-disk.ts` is how build scripts find those modules.
- `regenerate-artifacts.ts` orchestrates the generator scripts in the sibling `scripts/contracts/`, `scripts/docs/` and `scripts/scaffold/` directories and the root-level generated files. `scenarios/` supplies the persona and scenario data that `scenario:apply` and the generated personas file depend on.
- `scripts/audit/`, `scripts/mutation/` and `scripts/testing/` sit alongside as other tooling groups. `pairing/audit-twin.ts` covers the audit files the two repos share.
- The pre-commit hook (`.husky/pre-commit`), `ci.yml`, `docker/crontab` and the k8s setup manifests at the repo root call into this directory.

## Where to start

- `regenerate-artifacts.ts`: shows the ordered build chain and why the order matters.
- `run-script.ts`, then `ops/run-job.ts`: show how one-shot scripts and scheduled jobs boot and report outcomes.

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
- `scripts/ci/check-workflows.mts` — A CI check script (run via `npm run check:workflows`) that parses every GitHub Actions workflow and composite action in the repo's `.github` folder using GitHub's own `@actions/workflow-parser`. It catches files that are valid YAML but invalid workflows, such as an expression using a context unavailable at that location or a misspelt key. GitHub would otherwise reject these only after the push. The script is `.mts` because the parser is ES-module only and the repo's `.ts` files run as CommonJS.
- `scripts/ci/known-until.ts` — A CI script (`npm run check:expiry`) that reads the dates the repo has written down for revisiting (ignored vulnerability findings, "review by" exceptions) and enforces them. It warns 14 days ahead and fails once a date has passed, so renewing a date has to be a deliberate commit. The frontend carries a byte-identical copy.
- `scripts/ci/schedule-watchdog.ts` — A CI script that checks whether any scheduled GitHub Actions workflow across an account's repositories has silently stopped running. GitHub disables schedules after 60 days without repository activity and gives no notice, so a quiet weekly check looks the same as one that found nothing. The script exits non-zero (red) when it finds a sleeping schedule. It only reports. Re-enabling the workflow stays a manual step for the owner. It uses public data only, so a read-only token is enough.
- `scripts/ci/timeout-headroom.ts` — A CLI script (run with `tsx`) that measures how close each CI job runs to its `timeout-minutes` cap. For each workflow file in this repository and its paired frontend repository, it compares the median duration of each job over the last 10 successful runs with the cap the file sets. It prints a markdown table of jobs at 50 % of the cap or more, and flags those at 75 % or more. The weekly `pending-updates` issue embeds this table. A cap sized on a small tier can fail on the largest one, and a job that passes at 90 % of its cap is a flake waiting for a slow runner.
- `scripts/ci/unpushed.ts` — A CLI script (`npm run check:unpushed`) that warns, but never fails, when local commits have waited more than a day to be pushed to `origin`. The age is measured from the oldest commit that no `origin` branch has. The aim is to avoid reviewers reading stale code and to avoid losing unpushed work. The file says the frontend carries a byte-identical copy.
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
- `scripts/hooks/check-generated-fresh.ts` — A check-only script (`npm run check:generated`, run by `.husky/pre-commit`) that refuses a commit when committed generated files are stale. It never stages files and never writes into the working tree. It covers whatever `regenerate` writes that isn't gitignored: the shared-rules schemas, `shared/authorization-keys.generated.yaml`, the `shared/rules/*.generated.yaml` files (authorization-roles, frontend-links, cookies), `shared/scenarios/personas.generated.yaml`, `docker/crontab`, the tables inside `docs/`, and the alert-rule files on a tier that has the `observability` module.
- `scripts/hooks/stale-generated-files.ts` — Determines which committed files a regeneration would change. It is the core of the pre-commit hook's "refuse a stale generated file" check. It works from what is being committed rather than the working tree. It exports the git index to a scratch folder, regenerates there, and diffs the result against the export. Unsaved peer edits and files regenerated on disk but never staged therefore can't make a stale commit look fresh. The file's header notes the approach has the same shape as Kubernetes' `verify-generated.sh`.
- `scripts/modules-on-disk.ts` — Single source of truth for where the repo and its modules live on disk. Build scripts that need "each module that ships X" (a contract fragment, a probe list, a descriptor) call this file instead of each walking `src/modules` in their own way.
- `scripts/ops/check-config.ts` — A tiny ops script (`npm run tool -- config:check`) that validates the environment configuration and exits. It opens no connections and does no work. It exists because the `cron` container's healthcheck only sees that supercronic is alive, while each job judges configuration on its own. Without this check, a broken `.env` would look like a healthy container whose every job fails. Run before supercronic, it makes the container fail to start instead.
- `scripts/ops/prepare-job.ts` — Holds the two shared pieces of a scheduled job's lifecycle: what gets installed before the job runs (`prepareJob`) and how the work itself executes afterward (`runJobWork`). `run-job.ts` and the tests that drive a job through the runner's own path both use it. Every job boots the way the app does, with no per-job opt-in, so a mail built in cron reads like one built in the web process.
- `scripts/ops/reencrypt.ts` — A manually run ops script (`npm run tool -- reencrypt`) that re-encrypts every stored secret onto the newest key of its ring. A key rotation prepends a new key and keeps the old one so existing rows still decrypt, but nothing else moves those rows, so the old key can't be dropped until this runs. Run it after the rotation deploy, then remove the old key entry.
- `scripts/ops/run-job.ts` — The single runner for every scheduled job, invoked as `npm run job <name>` (e.g. `npm run job reap:orders`). It looks up the named job declaration, connects, boots like the app, runs the job (under its lease, if it has one), and records the outcome for `/observability/health`. It is meant to be run from cron (`docker/crontab`, generated from the same declarations), never on boot. With no name or an unknown name, it exits non-zero and lists the known jobs.
- `scripts/pairing/audit-twin.ts` — Checks that the audit files shared by this repo and its sibling repo (the frontend) stay identical, so a change made on one side can't silently fork. It is kept apart from `SHARED_FILES` because that list covers files this repo produces and copies across, while these files are authored on either side. The frontend carries a byte-identical copy of this script.
- `scripts/pairing/check-spec-identity.ts` — CLI entry point for the cross-repo contract check (`npm run check:pairing`). It verifies that files shared between this repo and its paired frontend checkout are identical, and fails if they have forked. It runs in `ci.yml` (which checks out the sibling and passes `FRONTEND_PATH`) and in `npm run complete`. The frontend runs the mirror-image check against `BACKEND_PATH`.
- `scripts/pairing/linked-worktree.ts` — Detects whether a checkout is a linked `git worktree` (as opposed to a repository's main working tree), and uses that to decide whether a write from one checkout into another should be refused. It exists so `sync:frontend` can enforce that frontend main only takes a contract from backend main.
- `scripts/pairing/paired-frontend-path.ts` — Single source of truth for locating the paired frontend checkout (a sibling repo of this backend). Every pairing script resolves the frontend through this file so they all agree on which checkout is meant, regardless of whether `.env` was loaded by `npm run` (it isn't).
- `scripts/pairing/spec-identity.ts` — Implements the cross-repo contract check. A set of files (specs, TLS pair, generated YAML) must be byte-for-byte identical in this backend repo and the paired frontend. A one-line edit on one side would silently fork what both sides' codegen believes they share, and a forked spec is still a valid spec, so neither CI would notice. The check tests IDENTITY (sha256 equality), not semantic equivalence.
- `scripts/pairing/sync-to-frontend.ts` — CLI script (`npm run sync:frontend`) that copies every backend-owned shared file listed in `SHARED_FILES` into the paired frontend checkout, then runs the frontend's `npm run regenerate`. The frontend's copies are outputs, so the backend may overwrite them. Files the two repos merely keep identical by convenience are not on the list and are never touched.
- `scripts/prune-stray-generated.ts` — Removes gitignored `*.generated.ts` files that this tier's generators would not write. A working slot that previously visited another branch keeps that branch's gitignored generated output, which breaks `tsc`. This script cleans those leftovers. Tracked files are never touched.
- `scripts/regenerate-artifacts.ts` — The single entry point behind `npm run regenerate`. It rebuilds every generated artifact (module registries, contract bundles, `api.generated/`, docs tables, crontab) by running an ordered chain of commands. The order is encoded in a script rather than a `&&` chain because the dependencies are non-obvious. For example, the app's own models import `@api/schemas.zod`, so `api.generated/` must exist before anything that imports module code runs. The script also hands the results to the paired frontend repo.
- `scripts/run-script.ts` — Entry-point wrapper for the one-shot scripts in `scripts/db/` and `scripts/ops/`, including every crontab line in `docker/crontab`. It gives scripts a non-zero exit code on failure, cleanup on both success and failure paths, a readable error logged through the shared logger, and a recorded job outcome that `GET /observability/health` and `job_last_success_timestamp_seconds` can see.
- `scripts/security/pending-updates.sh` — Keeps a single "Pending updates" GitHub issue current. It lists the open Dependabot pull requests of the backend and frontend repos. It also lists version-pinned binaries that have a newer upstream release. Dependabot can't see those pins (an `ARG`, an `env:` entry, a shell variable), and it doesn't read workflow `container:` images. It needs only `gh`.
- `scripts/setup/environment-file.ts` — Pure, text-level helpers for editing a dotenv file during setup: it fills only lines that still read exactly `KEY=<placeholder>` with a generated secret. It does no filesystem access. Reading, writing (temp file + rename, mode 0600) and copying `.env-example` on first run belong to `scripts/setup/index.ts`.
- `scripts/setup/index.ts` — Entry point for `npm run setup`. Takes a fresh clone to a usable `.env` in one command: it creates `.env` from `.env-example` if missing, then fills every still-placeholder secret with a freshly generated random value. It prints only key names, never values.
- `scripts/setup/required-keys.ts` — Computes the list of environment variables that `npm run setup` is allowed to fill in. It reads the boot gate's own config slices instead of keeping a separate list, so a newly added module's secret is covered automatically.
- `scripts/tool.ts` — The single runner for the one-file operator scripts, invoked as `npm run tool -- <name> [args]` (e.g. `npm run tool -- config:check`). With no name it lists the available tools, each with the first prose line of its file's header. An unknown name prints the same list and exits non-zero.

---
[[target-repo_INDEX|← target-repo index]]
