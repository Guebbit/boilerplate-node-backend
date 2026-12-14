---
source: scripts/regenerate-artifacts.ts
generated_at: 2026-12-14T07:23:18.609808+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/regenerate-artifacts.ts

## Purpose
Single entry point (`npm run regenerate`) that rebuilds every generated artifact in a fixed order, then hands backend-owned files to the paired frontend repo. It is a script rather than a `&&` chain because the step order is non-obvious. For example, `api.generated/` must exist before anything importing module code runs. It also backs `npm run check` (via `--check`) and `postinstall` (via `--install`).

## Key elements
- **`STEPS`**: the ordered chain of `Step` entries (`name`, `command`, `checks`, `install`, `because`). It covers:
  - module and scenario registries
  - authorization, roles, frontend-links, cookies and personas bundles
  - `gen:permission-vocabulary`
  - shared-rule schemas
  - `contracts:bundle`
  - `gen:api` and `gen:asyncapi`
  - docs generators: module graph, role matrix, dependency map, rate-limit budgets, scheduled jobs, audit actions
- **`Step` interface**:
  - `checks`: the command accepts `--check`.
  - `install`: `--install` runs it.
  - `because`: a one-line reason, printed as the step runs.
- **Mode flags**:
  - `skipSync` (`--no-sync`)
  - `checkOnly` (`--check`)
  - `installOnly` (`--install`)
  - `skipCheck` (`--check` plus env `SKIP_REGENERATE_CHECK=1`)
- **`run`**: runs a command with `execFileSync` from `REPO_ROOT`, inheriting stdio so the child's output is the progress report.
- **`steps`**: `STEPS` filtered by `checks` under `--check`, by `install` under `--install`, or all of `STEPS` otherwise.
- **`handOver`**: the final `sync:frontend` step. It is skipped with `--no-sync`, and skipped with a message (not fatal) if the paired frontend checkout is missing. Otherwise it runs `npm run sync:frontend`, then prints a closing line that depends on whether the frontend was touched.

## Relationships
- `scripts/cli.ts`: `hasFlag` parses `--no-sync` and `--install`. `--check` is read directly from the process arguments rather than through `hasFlag`.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, the working directory for every child command and for pruning.
- `scripts/pairing/paired-frontend-path.ts`: `resolveFrontendPath()` and `DEFAULT_FRONTEND_PATH` locate the paired frontend repo for the hand-over, and appear in the skip message.
- `scripts/prune-stray-generated.ts`: `pruneStrayGenerated(REPO_ROOT)` runs first, except under `--check`. It deletes stray gitignored generated files left by a branch switch and logs each one.
- The steps themselves are child processes: `scripts/docs/*`, `scripts/contracts/*`, and the `gen:*` npm scripts.

## Notes
- Order matters, and each step's `because` records what it must follow. For example, `kernel/permissions.ts` imports the permission vocabulary produced by the `gen:permission-vocabulary` step, and the kernel imports the audit-actions file built by the shared-rules step. Both are built before the first bundle, so the bundler can load the kernel on a clean checkout.
- `--check` and `--install` filter the steps, and `--check` skips the prune. The `--install` mode never does the paired-repo hand-over.
- `.husky/pre-commit` runs this with `--no-sync`. It never stages files; staleness of committed generated files is caught by `npm run check:generated`.
- With `skipCheck`, the script prints a notice and exits 0 immediately, because the pre-commit hook has just regenerated.
- The client collections (which read `scenarios/subjects.ts`) are not committed and are not a step.
- Most outputs are gitignored. The committed exceptions are the shared-rules schemas, the authorization keys, the crontab, and the docs tables.
