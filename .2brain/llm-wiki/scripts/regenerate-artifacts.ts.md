---
source: scripts/regenerate-artifacts.ts
source_sha256: 37994177a805edd299f6194f50999aa7d5134fe6978efd42e9e99dbdf79a9e95
context_sha256: 3685d86342a53acb900f0a1a65045991b3d26dc7d8dd4a47c034558387ca5870
generated_at: 2026-12-19T04:32:50.513513+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/regenerate-artifacts.ts

## Purpose
The single entry point behind `npm run regenerate`. It rebuilds every generated artifact (module registries, contract bundles, `api.generated/`, docs tables, crontab) by running an ordered chain of commands. The order is encoded in a script rather than a `&&` chain because the dependencies are non-obvious. For example, the app's own models import `@api/schemas.zod`, so `api.generated/` must exist before anything that imports module code runs. The script also hands the results to the paired frontend repo.

## Key elements
- **`STEPS`**: the ordered `Step[]` chain. Each step has a `name`, a `command` tuple, `checks` (accepts `--check`), `install` (runs under `--install`) and a `because` line that is printed as the run proceeds. The steps in order:
  - Module registry and scenario registries.
  - Authorization bundle, authorization roles, frontend links, cookies and personas.
  - `gen:permission-vocabulary`, shared rules, `contracts:bundle`, `gen:api` and `gen:asyncapi`.
  - The docs generators: module graph, role matrix, dependency map, rate-limit budgets, scheduled jobs and audit actions. These are `install: false`.
- **Mode flags**:
  - `--no-sync` (`skipSync`): regenerate without touching the paired repo.
  - `--check` (`checkOnly`): run only steps with `checks: true`, passing `--check` to each. Nothing is written.
  - `--install` (`installOnly`): run only `install` steps and skip the frontend hand-over. This is what `postinstall` uses.
  - `SKIP_REGENERATE_CHECK=1` (`skipCheck`): with `--check`, exits immediately. It is set by `.husky/pre-commit` after the hook has already regenerated.
- **`run`**: calls `execFileSync` with `cwd: REPO_ROOT` and inherited stdio, so each command's own output is the progress report. A failing step throws.
- **`steps`**: the filtered step list for the current mode.
- **`handOver`**: the final `sync:frontend` step, which hands backend-owned files to the paired frontend. It is skipped under `--no-sync`. It is also skipped, without failing, if no frontend checkout exists at `resolveFrontendPath()`, and it prints a hint naming `DEFAULT_FRONTEND_PATH` / `FRONTEND_PATH` in `.env`. It then prints a closing message that depends on whether sync was skipped. The file is truncated in the source I was given, so I can't confirm where or how `handOver` is invoked.

## Relationships
- `scripts/cli.ts`: provides `hasFlag`, used to read `--no-sync` and `--install`.
- `scripts/modules-on-disk.ts`: provides `REPO_ROOT`, the working directory for every spawned command and the root passed to the prune step.
- `scripts/pairing/paired-frontend-path.ts`: provides `resolveFrontendPath()` and `DEFAULT_FRONTEND_PATH`, used to locate the sibling frontend repo and to report where it was expected.
- `scripts/prune-stray-generated.ts`: provides `pruneStrayGenerated(REPO_ROOT)`. It runs before the steps in non-check mode and deletes gitignored generated files left over from a branch switch. Each removal is logged as `removed stray <file>`.

## Notes
- `--check` is read directly from `process.argv` rather than through `hasFlag`.
- It never stages files. `.husky/pre-commit` runs it with `--no-sync`, then `npm run check:generated` rejects a commit whose committed generated files are stale.
- Most outputs are gitignored. The committed exceptions are the shared-rules schemas, the authorization keys, the crontab and the docs tables.
- Steps with `checks: false` (`gen:permission-vocabulary`, `gen:api`, `gen:asyncapi`) are skipped under `--check`.
- The step counter shows `steps.length + 1` as the total unless `--install` is set, because the frontend hand-over counts as the last step.
- Client collections read `scenarios/subjects.ts`, are not committed, and are not a step.
