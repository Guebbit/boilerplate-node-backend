---
source: scripts/docs/generate-audit-actions.ts
source_sha256: d96e25b2a629a595c932cf48a707aca896f005839fa0a7a66c0b6a02b9f32976
context_sha256: 895d587c25f7ab1b60b17a73f698f4a049d31687e8beecfd4a9ce836fb79a705
generated_at: 2026-12-14T07:16:31.134347+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-audit-actions.ts

## Purpose
A `tsx` script that generates the audit action reference table in `docs/understand/events-and-logging.md`. It rewrites only the block between `<!-- audit-actions:start -->` and `<!-- audit-actions:end -->` and leaves the surrounding prose alone. Because the table is committed and reviewed, a renamed or added action shows up as a diff, so the page acts as the regression guard for the audit vocabulary. With `--check` it reports drift instead of writing, and `complete` runs it in that mode.

## Key elements
- `checkOnly`: set from `hasFlag('check')`. It switches between reporting drift and rewriting the page.
- `MODULES_ROOT`, `PAGE`, `START`, `END`: the module folder root, the target doc page, and the two marker strings.
- `DeclaredAction` / `AuditActionRow`: an action's `owner`, `varName`, `key` and `value`. A row adds `targetType`.
- `walk(directory)`: recursively lists `.ts` files, skipping `tests/` directories.
- `readModuleActions(file)`: imports a module's `audit.ts` for real, so a module that fails to load fails the generator. It finds the exported action map by shape, as the first export whose values are all strings. It returns that export's name and the map.
- `collectDeclaredActions()`: combines `coreAuditActions` (owner `infrastructure`) with the action map from every module that has an `audit.ts`, found through `modulesWith`.
- `TARGET_WINDOW` (300 characters) and `TARGET_FIELD`: the search window and the regex `targetType:` or `entity:` followed by a quoted string.
- `targetTypesOf(identifier, sources)`: finds every `varName.KEY` occurrence in the `src/` sources. It looks for a target field within the window around each one and collects the literal values.
- `targetTypeCell(types)`: renders the table cell. `—` means no literal was found, a single value is shown in backticks, and `(varies: …)` lists several sorted values.
- `actionTable(rows)`: builds the Markdown table with columns Module, Action, Value and Target type. Rows are sorted by owner, then key.
- `main()`: runs the steps above and passes the result to `applyMarkerBlocks`. The returned value becomes `process.exitCode`.

## Relationships
- `src/infrastructure/observability/audit.ts`: supplies `coreAuditActions`, the three app-level `security.*` actions.
- `scripts/docs/marker-block.ts`: `applyMarkerBlocks` does the marker replacement, the `--check` comparison, and the exit code.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT` and `modulesWith` for finding modules that have `audit.ts`.
- `scripts/cli.ts`: supplies `hasFlag`.
- `scripts/fail-script.ts`: `failScript` is the rejection handler for `main()`.
- `tests/unit/scripts/mutation/ci/waves.test.ts`: the file imports nothing from it; the link is only in the dependency graph.

## Notes
- `targetType` is not declared next to the action. It is scraped from the text of call sites, so the result is heuristic.
- The 300-character window is deliberately narrow. An action picked by a same-file helper and used far from the target literal shows `—`, because a wider window risks attributing the wrong target.
- `—` is also correct for the `security.*` actions, which have no object, and for generic helpers that take the target at runtime.
- The comments name `tests/cross-cutting/audit-actions.test.ts` as the check on structure (uniqueness, the dotted naming convention, every module covered). This page covers the vocabulary itself.
- Because `readModuleActions` finds the export by shape, a module's `audit.ts` must export a map of only strings, or it may be misidentified. If none matches, `varName` is an empty string and no actions are produced.
