---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: scripts/
files: 50
updated: 2026-12-24T23:47:00.749334+00:00
---

# scripts/

## Purpose

`scripts/` holds the repo's command-line tooling: CI checks, database and media setup, scheduled-job and ops runners, code generation, the pairing machinery that keeps this backend in step with its sibling frontend repo, and project-local ESLint rules. Most files are entry points for `npm run …` commands, `docker/crontab` lines, git hooks or CI jobs.

## Key parts

- **`ci/`**: checks run in CI or locally.
  - `check-workflows.mts` parses workflows with GitHub's own parser.
  - `known-until.ts` warns before ignore/exception dates expire and fails once they pass.
  - `licence-check.ts` reports licences needing review as a job summary and never fails the build.
  - `schedule-watchdog.ts` fails when a scheduled workflow has silently stopped running.
  - `timeout-headroom.ts` reports jobs running close to their `timeout-minutes` cap.
  - `unpushed.ts` warns, without failing, about old unpushed commits.
- **`db/`**: database and media setup.
  - `sync-indexes.ts` (`npm run db:sync`) and `index-sync.ts` reconcile MongoDB indexes with the module schemas. This is the repo's schema-migration mechanism. It is idempotent and by default never drops undeclared indexes. `index-sync.ts` is split out so tests can drive it.
  - `cache-clear.ts` clears this app's cached API responses from Redis.
  - `sync-media.ts` prepares the media bucket and uploads the fixture images.
- **`ops/`**: runtime jobs and maintenance.
  - `run-job.ts` is the single runner for scheduled jobs (`npm run job <name>`).
  - `prepare-job.ts` holds the shared boot and run steps.
  - `check-config.ts` validates the environment configuration.
  - `reencrypt.ts` moves stored secrets onto the newest key after a rotation.
- **`run-script.ts` and `fail-script.ts`**: the wrapper for one-shot scripts. It sets the exit code, cleans up, logs through the shared logger and records the job outcome. `fail-script.ts` is a dependency-free last-resort rejection handler.
- **`regenerate-artifacts.ts`, `prune-stray-generated.ts` and `hooks/`**: generation and freshness.
  - `regenerate-artifacts.ts` is the ordered entry point behind `npm run regenerate`.
  - `prune-stray-generated.ts` removes gitignored generated files left over from other branches.
  - `hooks/check-generated-fresh.ts` and `hooks/stale-generated-files.ts` refuse a commit when committed generated files are stale. They regenerate from an export of the git index, not the working tree.
- **`pairing/`**: cross-repo sync with the paired frontend.
  - `sync-to-frontend.ts` copies the backend-owned shared files across.
  - `check-spec-identity.ts` and `spec-identity.ts` check sha256 identity of shared files.
  - `audit-twin.ts` checks the audit files kept identical on both sides.
  - `paired-frontend-path.ts` locates the frontend checkout.
  - `linked-worktree.ts` stops writes from a linked worktree.
- **`eslint/`**: the project-local ESLint plugin, with one rule per file and `index.ts` as the aggregate. The rules cover barrel re-exports, stale file references in comments, controller promise chains ending in `.catch`, closure-aware nesting depth, hardcoded user-facing error text, and persistence imports outside the repository.
- **`setup/`**: `npm run setup` creates `.env` from `.env-example` and fills placeholder secrets with generated values. `required-keys.ts` derives which keys to fill from the boot config.
- **`security/pending-updates.sh`**: keeps the "Pending updates" issue current with open Dependabot PRs and outdated pinned binaries.
- **Shared helpers**: `cli.ts` (lenient flag parsing), `git-base.ts` (merge-base resolution and a sanitized git environment) and `modules-on-disk.ts` (the single source of where modules live on disk).

## How it connects

- **`src/` (app, infrastructure, kernel)**: the db and ops scripts, `run-script.ts` and `ops/run-job.ts` boot the app's own config, persistence, logging and runtime. Jobs boot "like the app". The ESLint rules enforce conventions of `src/` such as barrels, repositories and controllers.
- **`scripts/contracts/`, `scripts/docs/`, `scripts/audit/`, `scripts/scaffold/`, `scripts/mutation/`**: sibling script areas. `regenerate-artifacts.ts` chains the generators, and `modules-on-disk.ts` is the shared lookup for module-walking build scripts. `fail-script.ts` is kept import-free so docs generators can use it.
- **Repository root**: the scripts are wired to `npm run` commands, `.husky/pre-commit`, `ci.yml`, `docker/crontab` and `.env-example`.
- **`k8s/`**: `sync-media.ts` runs in `k8s/base/setup.yaml` before the app starts.
- **`scenarios/`**: `scenario:apply` calls `db/cache-clear.ts`, and the generated persona YAML is checked for freshness.
- **Frontend repo**: the `pairing/` scripts, plus byte-identical copies of several CI scripts, keep the two repos in sync.

## Where to start

- `scripts/regenerate-artifacts.ts`: shows the generation order and how outputs reach the frontend.
- `scripts/run-script.ts`, then `scripts/ops/run-job.ts`: show how one-shot scripts and scheduled jobs boot, fail and report.

## Connected modules
```mermaid
flowchart LR
    m_scripts["scripts/"]
    m_k8s["k8s/<br/>24 files"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts_audit["scripts/audit/<br/>27 files"]
    m_scripts_contracts["scripts/contracts/<br/>45 files"]
    m_scripts_docs["scripts/docs/<br/>19 files"]
    m_scripts_mutation["scripts/mutation/<br/>14 files"]
    m_scripts_scaffold["scripts/scaffold/<br/>10 files"]
    m_src["src/<br/>21 files"]
    m_src_app["src/app/<br/>16 files"]
    m_src_infrastructure["src/infrastructure/<br/>22 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>19 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_scripts --- m_k8s
    m_scripts --- m_scenarios
    m_scripts --- m_scripts_audit
    m_scripts --- m_scripts_contracts
    m_scripts --- m_scripts_docs
    m_scripts --- m_scripts_mutation
    m_scripts --- m_scripts_scaffold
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

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_k8s|k8s/]] · [[boilerplate-node-backend_scenarios|scenarios/]] · [[boilerplate-node-backend_scripts_audit|scripts/audit/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_scripts_mutation|scripts/mutation/]] · [[boilerplate-node-backend_scripts_scaffold|scripts/scaffold/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] · … and 1 more

## Files
- `scripts/ci/check-workflows.mts` — A CI check, run with `npm run check:workflows`. It parses every GitHub Actions workflow and composite action with GitHub's own parser (`@actions/workflow-parser`). It also enforces one Dependabot rule that no parser or schema covers. Some YAML is valid but is not a valid workflow, for example an expression that names a context the place doesn't have, or a misspelt key. GitHub only rejects that after the push, and this script rejects it in the commit check instead.
- `scripts/ci/known-until.ts` — A CI script (`npm run check:expiry`) that reads the dates the repo has written down for reviewing ignored findings or exceptions. It warns 14 days before a date and fails once the date has passed, so renewing one has to be a deliberate commit. The header says the frontend carries a byte-identical copy of this file.
- `scripts/ci/licence-check.ts` — A CI script that reads the lockfile (`package-lock.json`) and the allow file (`.github/licence-allow.yml`), both from the working directory, and prints a markdown report of packages whose licence needs a person's review, for use as a CI job summary. It never fails a build over a licence. Findings are decisions to record, not errors. The frontend keeps a byte-identical copy of this file.
- `scripts/ci/schedule-watchdog.ts` — A CI script that checks whether any scheduled GitHub Actions workflow across an account's repositories has silently stopped running. GitHub disables schedules after 60 days without repository activity and gives no notice, so a quiet weekly check looks the same as one that found nothing. The script exits non-zero (red) when it finds a sleeping schedule. It only reports. Re-enabling the workflow stays a manual step for the owner. It uses public data only, so a read-only token is enough.
- `scripts/ci/timeout-headroom.ts` — A CLI script (run with `tsx`) that measures how close each CI job runs to its `timeout-minutes` cap. For each workflow file in this repository and its paired frontend repository, it compares the median duration of each job over the last 10 successful runs with the cap the file sets. It prints a markdown table of jobs at 50 % of the cap or more, and flags those at 75 % or more. The weekly `pending-updates` issue embeds this table. A cap sized on a small tier can fail on the largest one, and a job that passes at 90 % of its cap is a flake waiting for a slow runner.
- `scripts/ci/unpushed.ts` — A CLI script (`npm run check:unpushed`) that warns, but never fails, when local commits have waited more than a day to be pushed to `origin`. The age is measured from the oldest commit that no `origin` branch has. The aim is to avoid reviewers reading stale code and to avoid losing unpushed work. The file says the frontend carries a byte-identical copy.
- `scripts/cli.ts` — Small command-line helper for scripts. It reads `--flag value` and `--flag=value` arguments through `node:util`'s `parseArgs`, so individual scripts don't need their own `indexOf`/`startsWith` parsing. Parsing is lenient (`strict: false`): unknown flags and positionals are ignored, which matches how `npm run x -- --flag` passes extra flags that npm itself adds.
- `scripts/db/cache-clear.ts` — A manual CLI script that deletes every cached API response belonging to this app from Redis. The API invalidates its own cache on writes, but writes that bypass it (`scenario:apply`, one-off scripts under `ops/`, a `mongosh` session) leave stale answers being served until TTL expiry. `scenario:apply` calls this automatically. Run it by hand after any manual database surgery.
- `scripts/db/index-sync.ts` — Reconciles the database's MongoDB indexes with the indexes declared by module schemas. This is the repo's entire "schema migration" mechanism. It re-applies a desired state on every deploy, with no changelog or versioning. It adds missing indexes and never drops undeclared ones unless the caller asks to prune, so an older release cannot delete a newer release's indexes. It is split from `sync-indexes.ts` so tests can drive the reconciliation, because that file opens a connection and runs on import.
- `scripts/db/sync-indexes.ts` — CLI script behind `npm run db:sync` that makes the database's indexes match the schemas declared on each module's `model.ts`. It replaces the schema half of a migration tool. It is idempotent, so it can run on every boot and deploy. By default it only adds indexes and never drops undeclared ones, so a rolled-back older release can't delete a newer release's indexes.
- `scripts/db/sync-media.ts` — Deploy-time setup script (`npm run db:sync-media`) that makes the media bucket ready to serve. It enables the bucket's website endpoint and uploads the committed fixture images (`public/images/seed/` and `public/images/system/`) that the bucket lacks. This is needed because with `NODE_MEDIA_DRIVER=s3`, `/images/*` is served from the bucket, so a fresh bucket would return 404 for seeded products and the pending placeholder. It runs before `app` starts: in compose's `setup` service, in `k8s/base/setup.yaml`, and in the development stack's `db:bootstrap`.
- `scripts/eslint/barrel-allowed-sources.ts` — A custom ESLint rule (`barrelAllowedSources`) that restricts what a module's barrel (`index.ts`) may re-export. A barrel may publish services, domain rules, events and emails as values, and the model and presenter(s) as types only. Repositories, the model's runtime value, presenter functions and wiring files are never allowed, in any export form. The rule enforces the "published language" barrel rule from `docs/understand/strategic-ddd.md` §5.
- `scripts/eslint/comment-links.ts` — Defines a custom ESLint rule, `commentLinks`, that flags stale `.ts`/`.tsx` file references inside comments. A comment citing a file that no longer exists is reported, so renamed or removed files don't leave comments pointing at nothing. Because comments aren't in the AST, the rule scans the token stream's comments (`getAllComments()`).
- `scripts/eslint/controller-chain-must-catch.ts` — Defines a custom ESLint rule, `controllerChainMustCatch`, that requires a promise chain started in a controller to end in `.catch()`. The global handler in `app.ts` is only a safety net: it can answer a misleading status (e.g. a bad request reported as 500), and it cannot clean up after a failure (e.g. an orphaned upload) or record a domain metric.
- `scripts/eslint/index.ts` — Entry point for this repo's project-local ESLint plugin. It aggregates the individual rule implementations into a single rule table that `eslint.config.ts` registers. The rules live in-repo rather than in a published plugin because they encode this repo's conventions and have a single consumer. Each rule has its own file so it can be unit-tested with `RuleTester` (`tests/unit/scripts/eslint/`).
- `scripts/eslint/max-depth-through-closures.ts` — A custom ESLint rule, `maxDepthThroughClosures`, that limits block nesting while counting *through* callbacks. ESLint's built-in `max-depth` resets to zero inside every function, so a `.then` callback or an arrow passed to `.map` hides the depth a reader still carries. This rule keeps counting across those closures. Its definition is meant to match the PHP twin's `MaxNestingDepthRule` line for line.
- `scripts/eslint/no-hardcoded-user-text.ts` — A custom ESLint rule that forbids hardcoded user-facing copy in error responses. The text a user reads comes from the `errors` argument of `rejectResponse` and `generateReject`, because the envelope's own `message` is derived from the status by `resolveErrorMessage` and cannot be passed. The rule ensures that text comes from a dictionary (`t(…)`) rather than a literal at the call site.
- `scripts/eslint/no-persistence-imports.ts` — Defines an ESLint rule, `noPersistenceImports`, that keeps persistence behind the repository. A collection has one door (`repository.ts`), and any other file that imports a model or repository is treated as a second door. The rule flags those imports by imported name and by module path. It references `docs/understand/layers.md#persistence-behind-the-repository`.
- `scripts/fail-script.ts` — Provides `failScript`, a last-resort handler for a script's top-level promise rejection: it logs that the script failed and sets a non-zero exit code. It lives in its own import-free file so that docs generators can use it without pulling in the logger, config, or Mongoose that `run-script.ts` loads.
- `scripts/git-base.ts` — Shared git helpers for repo scripts that compare the current work against a base ref. It supplies a sanitized environment for nested `git` calls and a `mergeBase` resolver that finds the common ancestor of `HEAD` and a base ref, so diffs cover only what would actually ship. It handles the case where the default `origin/main` is missing in a clone.
- `scripts/hooks/check-generated-fresh.ts` — A check-only script (`npm run check:generated`, run by `.husky/pre-commit`) that refuses a commit when committed generated files are stale. It never stages files and never writes into the working tree. It covers whatever `regenerate` writes that isn't gitignored: the shared-rules schemas, `shared/authorization-keys.generated.yaml`, the `shared/rules/*.generated.yaml` files (authorization-roles, frontend-links, cookies), `shared/scenarios/personas.generated.yaml`, `docker/crontab`, the tables inside `docs/`, and the alert-rule files on a tier that has the `observability` module.
- `scripts/hooks/stale-generated-files.ts` — Determines which committed files a regeneration would change. It is the core of the pre-commit hook's "refuse a stale generated file" check. It works from what is being committed rather than the working tree. It exports the git index to a scratch folder, regenerates there, and diffs the result. Unsaved edits or unstaged regenerated files therefore can't make a stale commit look fresh. The approach follows the same shape as Kubernetes' `verify-generated.sh`, an external script.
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
- `scripts/security/pending-updates.sh` — Keeps a single "Pending updates" GitHub issue current. The issue lists the open Dependabot pull requests of the backend and frontend repos. It also lists version-pinned binaries that have a newer upstream release. Dependabot can't see those pins: they sit in Dockerfile `ARG`s, workflow `env:` entries and shell variables. It also never reads workflow `container:` images. The script needs only `gh` and runs without an npm install, because the workflow that runs it holds `issues: write`.
- `scripts/setup/environment-file.ts` — Pure, text-level helpers for editing a dotenv file during setup: it fills only lines that still read exactly `KEY=<placeholder>` with a generated secret. It does no filesystem access. Reading, writing (temp file + rename, mode 0600) and copying `.env-example` on first run belong to `scripts/setup/index.ts`.
- `scripts/setup/index.ts` — Entry point for `npm run setup`. Takes a fresh clone to a usable `.env` in one command: it creates `.env` from `.env-example` if missing, then fills every still-placeholder secret with a freshly generated random value. It prints only key names, never values.
- `scripts/setup/required-keys.ts` — Computes the list of environment variables that `npm run setup` is allowed to fill in. It reads the boot gate's own config slices instead of keeping a separate list, so a newly added module's secret is covered automatically.
- `scripts/testing/machine-budget.ts` — This file is the single place that decides how hard the test runners may push the current machine. It reads available memory (`MemAvailable` through `process.availableMemory()`, not `os.totalmem()`) and the caller's declared per-unit cost. From those it sizes worker counts, per-process heap caps, and shard counts. An explicit environment variable overrides any heuristic here. The one exception is `JEST_WORKERS`, which is clamped to what the memory budget can feed.
- `scripts/testing/measure-scaffold.ts` — Implements `npm run measure:scaffold`, a report-only check of whether a freshly scaffolded module passes the repo's own gate. It copies the checkout to a scratch directory, scaffolds two modules there, runs the checks a developer would run next, and prints a PASS/FAIL summary. It takes minutes, so it is not part of the commit gate. Run it after changing `scripts/scaffold/` or shared files the scaffolder touches (the roles YAML, the conformance fixture). It covers what the scaffolder's unit tests can't: compiling, linting, the generated module's own tests, cross-cutting rules, and the docs build.
- `scripts/testing/order-seed.ts` — Computes the shuffle seed used for every backend test run. The seed is derived from the commit, so one commit always yields one test order. Anyone on that commit can replay a red run with `--seed=<n>`. A new commit gives a new order, so a test that depends on its neighbour fails on the commit that introduces the dependency. Jest shuffles tests inside a file only, never the files themselves (`--randomize`). The frontend derives its seed the same way in its own `order-seed.ts`.
- `scripts/testing/report-results.ts` — A `tsx` CLI script (`npm run test:report`) that reads a Jest-style JSON test report and prints a summary a raw log can't give: results grouped by module and where the time went. It only reports; it never gates the build. The frontend has a declared, unchecked fork of this file (not listed in `SHARED_FILES`).
- `scripts/testing/run-prism-smoke-test.ts` — A script (`npm run test:prism`) that starts a Prism mock server against `openapi.yaml`, probes one route, and exits 0 or 1. Prism serves the spec's own examples, so a passing run shows the OpenAPI document is complete enough to mock, which makes this a contract smoke test rather than an app test. It is kept out of the pre-commit gate because it binds a real port.
- `scripts/testing/run-staged-tests.ts` — A script behind `npm run test:staged`, the last step of `.husky/pre-commit`. It runs, file by file, every staged test that the light gate (`complete:light:gates`) does not cover: the integration, contract and fuzz files. The light gate skips every suite that needs `mongod`. Without this step, a new integration test would first run at merge time, far from the commit that broke it.
- `scripts/testing/run-suite.ts` — A CLI wrapper (`tsx`) behind `npm run test:<layer>` that runs one test layer as sequential jest processes. It exists to bound memory on small machines. Jest's process keeps what each test file allocates, so a large layer would hit Node's heap ceiling. The wrapper splits the layer into shards, so each process exits after N files, and it caps workers.
- `scripts/testing/scratch-copy.ts` — Builds a disposable copy of the checkout that the `measure:*` scripts can freely damage (strip the shop, scaffold a module) before running the repo's own checks against what remains. The measurement concerns the state of the *source* after a change, so dependencies are symlinked rather than reinstalled.
- `scripts/testing/suites.ts` — Defines the test layers that `npm run test:*` scripts name: which jest path patterns each layer owns and whether its files may run side by side. It is a separate file so the layer runner and the staged-tests step can share one list. `run-suite.ts` executes on import, so it can't be imported just for its table.
- `scripts/tool.ts` — The single runner for the one-file operator scripts, invoked as `npm run tool -- <name> [args]` (e.g. `npm run tool -- config:check`). With no name it lists the available tools, each with the first prose line of its file's header. An unknown name prints the same list and exits non-zero.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
