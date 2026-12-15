---
source: scripts/docs/generate-rate-limit-budgets.ts
source_sha256: 307fddbd304122288239035f665f402b5a41483c6363d4db6e2bff16c6962a26
context_sha256: f3cdeb8beb9e51ecac14587327814536bc8528a264e3a5f250b03453f1438601
generated_at: 2026-12-14T10:07:03.866529+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-rate-limit-budgets.ts

## Purpose
A `tsx` script that generates the rate-limit budget table in `docs/understand/security.md`. It reads `RateLimitBudget` data from every enabled module's manifest, plus `INFRASTRUCTURE_RATE_LIMITS`, and rewrites the block between marker comments. Surrounding prose is left untouched. It exists so the doc cannot silently drift when a budget's default, window or env var changes in code.

## Key elements
- `checkOnly` — true when the `--check` flag is passed. The script then reports drift instead of rewriting the page. `complete` runs it this way.
- `PAGE` — path to `docs/understand/security.md`, resolved from the repo root.
- `START` / `END` — the markers `<!-- rate-limit-budgets:start -->` and `<!-- rate-limit-budgets:end -->`. Everything between them is replaced.
- `rows` — a flat list of budgets, each tagged with an `owner`.
  - Module budgets come from `resolveRateLimits([appModule])` for each entry in `enabledModules`, with the owner set to the module name.
  - Infrastructure budgets come from `INFRASTRUCTURE_RATE_LIMITS`, with the owner set to `infrastructure`.
- `windowCell` — renders a window. `'shared'` becomes `` `NODE_RATE_LIMIT_WINDOW_MS` ``. Any other value is rendered as `<n>ms`.
- `auditedCell` — renders `audited` as `first per window` (for `'first'`), `yes` or `no`.
- `budgetTable` — builds the Markdown table with the columns Budget, Namespace, Owner, Env var, Default, Window, Keyed by and Audited. It has one row per budget.
- The trailing `applyMarkerBlocks(...)` call writes or checks the page. It sets `process.exitCode` from the returned code and routes errors to `failScript`.

## Relationships
- `src/modules.ts` — supplies `enabledModules`, which the rows are built from.
- `src/kernel/registry.ts` — `resolveRateLimits` extracts the budgets from each module.
- `src/infrastructure/http/middlewares/rate-limit.ts` — supplies `INFRASTRUCTURE_RATE_LIMITS`, the non-module budgets.
- `src/types/index.ts` and `src/types/rate-limit-budget.ts` — define the `RateLimitBudget` type, imported via `@types`.
- `scripts/docs/marker-block.ts` — `applyMarkerBlocks` does the marker replacement and the drift check.
- `scripts/cli.ts` — `hasFlag` reads `--check`.
- `scripts/modules-on-disk.ts` — `REPO_ROOT` (imported as `ROOT`).
- `scripts/fail-script.ts` — `failScript` handles a rejected promise.

## Notes
- It follows the same shape as `generate-role-matrix.ts`.
- The script does not check that the budgets are internally consistent. The header comment says it relies on `tests/cross-cutting/rate-limit-budgets.test.ts` having already run in `complete`.
- Running it has side effects at import time: `checkOnly`, `rows` and the `applyMarkerBlocks` call all execute on load. It is meant to be run as a script, not imported.
