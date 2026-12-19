---
source: scripts/regenerate-artifacts.ts
source_sha256: 417820a3327d1de227bd1d2bb71f976d51e4b6bde8835f3e6bba2d61d77bccd3
context_sha256: 3685d86342a53acb900f0a1a65045991b3d26dc7d8dd4a47c034558387ca5870
generated_at: 2026-12-19T06:07:00.564791+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/regenerate-artifacts.ts

## Purpose
The single entry point for `npm run regenerate`. It rebuilds every generated artifact (bundles, `*.generated.ts`, `api.generated/`, and the docs tables and config files that generators rewrite) by running an ordered list of commands. It is a script rather than a `&&` chain because the order is not obvious. Most of the ordering exists because the app's own models import `@api/schemas.zod`, so `api.generated/` must exist before anything that imports a module's code runs.

## Key elements
- **`STEPS`**: the ordered chain of `Step` entries. Each entry has:
  - `name`: the label shown in the progress report.
  - `command`: the executable and its arguments.
  - `checks`: whether the command accepts `--check`.
  - `install`: whether `npm install` runs it.
  - `because`: a one-line note on what the step produces and why it sits at that position.
- **Step groups, in order**:
  - Registries and bundles: module registry, scenario registries, authorization bundle, authorization roles, frontend links, cookies, personas.
  - Code generation: `gen:permission-vocabulary`, shared rules, `contracts:bundle`, `gen:api`, `gen:asyncapi`.
  - Docs and ops outputs, none of which run under `--install`: module graph, role matrix, dependency map, rate-limit budgets, scheduled jobs, alert rules, audit actions.
- **Flags and env**:
  - `--no-sync` (`skipSync`): regenerate without touching the paired frontend repo.
  - `--check` (`checkOnly`): run only the steps with `checks: true`, passing `--check` so nothing is written. This is the first half of `npm run check:contracts`.
  - `--install` (`installOnly`): run only the steps with `install: true`, and do no frontend hand-over. This is what `postinstall` runs.
  - `SKIP_REGENERATE_CHECK=1` (`skipCheck`): with `--check`, exits immediately. `.husky/pre-commit` sets it because the hook has just regenerated.
- **`run`**: runs a command with `execFileSync`, with `cwd` set to `REPO_ROOT` and inherited stdio. A failing step therefore throws and stops the run.
- **`steps`**: the filtered list for the current mode.
- **`handOver`**: the last step, `sync:frontend`. It runs `npm run sync:frontend` only if the paired frontend checkout exists and `--no-sync` is not set. Otherwise it prints a skip message.

## Relationships
- `./cli`: provides `hasFlag`, used to read `--no-sync` and `--install`.
- `./modules-on-disk`: provides `REPO_ROOT`, the working directory for every spawned command.
- `./pairing/paired-frontend-path`: provides `resolveFrontendPath()` and `DEFAULT_FRONTEND_PATH`. They decide whether the frontend hand-over runs and what path appears in the skip message.
- `./prune-stray-generated`: provides `pruneStrayGenerated(REPO_ROOT)`. Unless `--check` is set, it runs first and deletes leftover gitignored generated files, such as those left by a branch switch, logging each as `removed stray`.
- The `STEPS` entries invoke generator scripts under `scripts/docs/` and `scripts/contracts/`, plus the npm scripts `gen:*` and `sync:frontend`.

## Notes
- `--check` is read directly from `process.argv` rather than through `hasFlag`.
- Progress lines read `[regenerate] i/N name`. N is `steps.length + 1`, which counts the `sync:frontend` slot, except under `--install`, where there is no hand-over.
- The `--check` and `--install` filters are applied to the same list, and `--check` takes precedence if both are passed. Steps with `checks: false` (`gen:*` npm scripts) are not verified under `--check`.
- A missing paired frontend is deliberately a skip, not a failure, so a solo clone can still regenerate. `npm run sync:frontend` run directly still fails loudly.
- The script never stages files. `.husky/pre-commit` runs it with `--no-sync` and then runs `npm run check:generated` to reject stale committed generated files.
- Client collections (which read `scenarios/subjects.ts`) are not committed and are not a step.
