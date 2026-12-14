---
source: scripts/docs/generate-rate-limit-budgets.ts
source_sha256: 307fddbd304122288239035f665f402b5a41483c6363d4db6e2bff16c6962a26
context_sha256: f3cdeb8beb9e51ecac14587327814536bc8528a264e3a5f250b03453f1438601
generated_at: 2026-12-14T07:17:24.709353+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-rate-limit-budgets.ts

## Purpose
A `tsx` script that generates the rate-limit budget table in `docs/understand/security.md`. It reads `RateLimitBudget` data from every enabled module's manifest, plus `INFRASTRUCTURE_RATE_LIMITS`, and rewrites the block between marker comments. It exists so the doc can't silently go stale when a budget's default, window or env var changes in code. Prose outside the markers is left untouched.

## Key elements
- `checkOnly` — set from the `--check` CLI flag. In this mode the script reports drift instead of rewriting the page. `complete` runs it this way.
- `PAGE` — path to `docs/understand/security.md`, resolved against the repo root.
- `START` / `END` — the markers `<!-- rate-limit-budgets:start -->` and `<!-- rate-limit-budgets:end -->`. Everything between them is replaced.
- `rows` — the flat list of budgets, each tagged with an `owner`. Each enabled module's budgets come from `resolveRateLimits([appModule])` with the module's name as owner. Infrastructure budgets get the owner `infrastructure`.
- `windowCell` — renders the window. `'shared'` becomes `` `NODE_RATE_LIMIT_WINDOW_MS` ``, and a number becomes `<n>ms`.
- `auditedCell` — renders `audited` as `first per window` (for `'first'`), `yes` or `no`.
- `budgetTable` — builds the Markdown table. Columns are Budget, Namespace, Owner, Env var, Default (`defaultMax`), Window, Keyed by and Audited.
- The top-level `applyMarkerBlocks(...)` call does the write or check. Its resulting code becomes `process.exitCode`, and errors go to `failScript`.

## Relationships
- `src/modules.ts` — supplies `enabledModules`, which is iterated for budgets.
- `src/kernel/registry.ts` — supplies `resolveRateLimits`, which extracts each module's budgets.
- `src/infrastructure/http/middlewares/rate-limit.ts` — supplies `INFRASTRUCTURE_RATE_LIMITS`.
- `src/types/index.ts` and `src/types/rate-limit-budget.ts` — the `RateLimitBudget` type, imported from `@types`.
- `scripts/docs/marker-block.ts` — `applyMarkerBlocks` does the marker replacement and the `--check` drift detection.
- `scripts/modules-on-disk.ts` — supplies `REPO_ROOT`, imported as `ROOT`.
- `scripts/cli.ts` — supplies `hasFlag` for `--check`.
- `scripts/fail-script.ts` — supplies `failScript`, the rejection handler.

## Notes
- The table is generated at import time and the script runs on load. There is no exported API.
- The script follows the same pattern as `generate-role-matrix.ts`.
- It does not validate budgets. The header comment says it relies on `tests/cross-cutting/rate-limit-budgets.test.ts` having already run in `complete` to check internal consistency.
