---
source: scripts/regenerate-artifacts.ts
source_sha256: f77380a40afef7d39cd7a22b1ef19fffd994faf4e3565f8173b336b571eae722
context_sha256: 3685d86342a53acb900f0a1a65045991b3d26dc7d8dd4a47c034558387ca5870
generated_at: 2026-12-14T10:12:45.508568+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/regenerate-artifacts.ts

## Purpose
The single entry point behind `npm run regenerate`. It runs every artifact generator in a fixed order, then hands the backend-owned files to the paired frontend repo. A script is used instead of a `&&` chain because the order is not obvious. The app's own models import `@api/schemas.zod`, so `api.generated/` has to exist before anything that imports module code runs.

## Key elements
- **`STEPS`**: the ordered list of `Step` entries. The same list serves `regenerate`, `--check` and `--install`.
- **`Step`**: an interface with `name`, `command`, `checks` (the command accepts `--check`), `install` (`npm install` runs it) and `because` (a one-line reason for the step and its position, printed as the run proceeds).
- **Step order in `STEPS`**: module registry, scenario registries, authorization bundle, authorization roles, frontend links, cookies and personas bundles, `gen:permission-vocabulary`, shared rules, `contracts:bundle`, `gen:api`, `gen:asyncapi`. These are the `install` steps. After them come the docs/ops steps (module graph, role matrix, dependency map, rate-limit budgets, scheduled jobs, alert rules, audit actions), which are not `install`.
- **Flags**:
  - `--no-sync` skips the frontend hand-over.
  - `--check` verifies instead of writing.
  - `--install` runs only the `install` steps and does no hand-over.
  - `SKIP_REGENERATE_CHECK=1` (env var), combined with `--check`, exits early.
- **`run`**: calls `execFileSync` from `REPO_ROOT` with inherited stdio, so each command's own output is the progress report.
- **`steps`**: the filtered list for the current mode. Under `--check` it keeps only steps with `checks: true`, and each of those gets `--check` appended. Under `--install` it keeps only `install` steps.
- **`handOver`**: the final `sync:frontend` step. It is skipped with `--no-sync`. It is also skipped, not fatal, when no paired-frontend checkout exists on disk. Otherwise it runs `npm run sync:frontend`.

## Relationships
- `scripts/cli.ts`: supplies `hasFlag`, used to read `--no-sync` and `--install`.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, used as the `cwd` for every spawned command and as the argument to `pruneStrayGenerated`.
- `scripts/pairing/paired-frontend-path.ts`: supplies `resolveFrontendPath` and `DEFAULT_FRONTEND_PATH`. They locate the sibling frontend checkout and are used in the skip message.
- `scripts/prune-stray-generated.ts`: supplies `pruneStrayGenerated`. Before the steps run (not under `--check`), it removes gitignored generated files left by a branch switch and logs each removal.
- The step commands are separate scripts under `scripts/docs/` and `scripts/contracts/`, plus npm scripts, that this file spawns as subprocesses. It does not import them.

## Notes
- `--check` is the first half of `npm run check`. It is read directly from `process.argv` rather than through `hasFlag`.
- `.husky/pre-commit` runs this script with `--no-sync`. It never stages files.
- `postinstall` runs it with `--install`.
- Most outputs are gitignored. The committed exceptions are the shared-rules schemas, the authorization keys, the two Prometheus alert files, the crontab and the docs tables that the doc steps rewrite.
- The `gen:*` npm steps have `checks: false`, so they are skipped under `--check`.
- The progress counter adds 1 to the step total for the `sync:frontend` hand-over, except under `--install`.
- Client collections that read `scenarios/subjects.ts` are not committed and are not a step.
