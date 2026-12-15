---
source: scripts/docs/generate-audit-actions.ts
source_sha256: d96e25b2a629a595c932cf48a707aca896f005839fa0a7a66c0b6a02b9f32976
context_sha256: 895d587c25f7ab1b60b17a73f698f4a049d31687e8beecfd4a9ce836fb79a705
generated_at: 2026-12-14T10:06:16.936746+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-audit-actions.ts

## Purpose
A `tsx` script that generates the audit action reference table in `docs/understand/events-and-logging.md`. It rewrites only the block between `<!-- audit-actions:start -->` and `<!-- audit-actions:end -->` and leaves the surrounding prose alone. Because the table is committed and reviewed, a renamed or added action shows up as a diff, so the page works as the regression guard for the audit vocabulary. With `--check` it reports drift instead of writing, and `complete` runs it that way.

## Key elements
- `checkOnly`: true when the `check` flag is passed (via `hasFlag`).
- `DeclaredAction` / `AuditActionRow`: an action's `owner`, `varName`, `key` and `value`. A row adds `targetType`.
- `walk(directory)`: recursively lists `.ts` files, skipping `tests/` directories.
- `readModuleActions(file)`: dynamically imports a module's `audit.ts` and finds the exported map by shape, meaning an object whose values are all strings. A module that fails to load makes the generator fail.
- `collectDeclaredActions()`: combines `coreAuditActions` (owner `infrastructure`) with the action map of every module under `src/modules` that has an `audit.ts`.
- `TARGET_WINDOW` (300 chars) and `TARGET_FIELD` (`targetType:` or `entity:` followed by a quoted literal): the text-scan heuristic for a call site's target.
- `targetTypesOf(identifier, sources)`: finds each `varName.KEY` reference in `src/` and looks 300 characters either side for a target literal. It returns the set of literals it found.
- `targetTypeCell(types)`: renders the set as `—` (none found), `` `x` `` (one), or `(varies: ...)` (several, sorted).
- `actionTable(rows)`: builds the Markdown table (Module, Action, Value, Target type), sorted by owner and then key.
- `main()`: collects actions, reads all `src` sources, builds the rows, and sets `process.exitCode` from `applyMarkerBlocks`. Errors go to `failScript`.

## Relationships
- `src/infrastructure/observability/audit.ts`: supplies `coreAuditActions`, the three app-level `security.*` actions.
- `scripts/docs/marker-block.ts`: `applyMarkerBlocks` does the marker-delimited rewrite or the `--check` drift report.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT` and `modulesWith(MODULES_ROOT, 'audit.ts')` to find modules that declare audit actions.
- `scripts/cli.ts`: supplies `hasFlag` for `--check`.
- `scripts/fail-script.ts`: supplies `failScript`, the top-level rejection handler.
- `tests/unit/scripts/mutation/ci/waves.test.ts`: a graph neighbor, but this file has no visible interaction with it.

## Notes
- The target type is read from the text of the call sites. It is not declared next to the action. `—` appears when no call site names a literal, for example the `security.*` actions or a generic helper that takes the target at runtime. `(varies: …)` appears when more than one literal is found.
- An action chosen by a same-file helper and read back at a call site farther away than the 300-character window is deliberately left as `—`. This avoids a wrong attribution from a wider search.
- The window covers two shapes: `targetType:` after the action in a `recordAudit` call, and `entity:` before `auditAction:` in the shared `createDeleteController` spec.
- If a module's `audit.ts` has no all-string export, `varName` becomes `''` and the module contributes no actions.
