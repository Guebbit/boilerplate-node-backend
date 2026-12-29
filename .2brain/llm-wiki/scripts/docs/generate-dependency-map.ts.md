---
source: scripts/docs/generate-dependency-map.ts
source_sha256: 281208e4feacf18bca5c03c4ef864343d1cc46022cfbc6b4245ee5d23252512a
context_sha256: 6d02a8feb42bc18df986c203af211da75fc7c078eb5695eb261377158d0fb0db
generated_at: 2026-12-29T05:06:23.997916+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-dependency-map.ts

## Purpose
A `tsx` script that generates the two tables in `docs/reference/package-dependencies.md`. It lists every `package.json` dependency, grouped by purpose. Packages that no hand-kept group claims are listed under the single module that imports them. The generator rewrites only the content between marker comments and leaves the surrounding prose alone. With `--check` it reports drift instead of writing, and `complete` runs it that way. The package list and the importers are derived by scanning source. Group membership and one-line purposes are hand-kept in `scripts/docs/dependency-groups.ts`.

## Key elements
- `checkOnly`: set from `hasFlag('check')`. When true, the script reports drift and does not rewrite the page.
- `PAGE`, `RUNTIME_START/END`, `DEV_START/END`: the target page and the two marker pairs (`dependency-map:runtime` and `dependency-map:dev`).
- `SCAN_DIRECTORIES` and `SCAN_FILES`: the places ownership is read from. These are `src`, `scenarios` and `scripts`, plus root tool configs (eslint, orval, the jest configs, `.dependency-cruiser.cjs`).
- `ALIAS_PREFIXES`: tsconfig path aliases (`@modules/`, `@kernel/` and so on) that are never treated as packages.
- `readManifest()`: reads `dependencies` and `devDependencies` names from `package.json`.
- `walk()`: recursively collects source files. It skips `tests/` folders and `.test.`/`.spec.` files.
- `ownerOf()`: coarsens a file path to an owner. The owner is `module:<name>` for `src/modules/<name>/`, or one of `kernel`, `domain-primitives`, `infrastructure`, `scenarios`, `scripts` or `app`.
- `importSpecifiers()`: uses a regex to pull `from "x"` and `require("x")` targets. It drops relative paths and aliases.
- `packageFor()`, `packageRootOf()`, `isBuiltin()`: map a specifier to a declared package, to its installable root name (scope kept whole), or to a Node built-in.
- `readOwnership()`: builds a map of package to the set of owners that import it. It throws `undeclaredImportError` if a file imports something that exists in `node_modules` but is not declared in `package.json`.
- `soleModuleOwner()`: returns the module name when a package's only importer is a single `src/modules/<name>/`.
- `Row`, `groupRows()`, `moduleOwnedRow()`: build the table rows. `groupRows` makes one row per hand-kept group that has at least one present package. `moduleOwnedRow` makes a single "Owned by a module" row for unclaimed packages with one module owner. That row links to `../modules/<module>.md`.
- `ungrouped()` and `ungroupedError()`: find packages with no group and no single module owner. The run stops with an error that tells you to add them to `RUNTIME_GROUPS` or `DEV_GROUPS`, or to uninstall them.
- `renderTable()`: renders one half of the page (Runtime or Dev) as a markdown table. Its body is not visible in the provided content.

## Relationships
- `scripts/docs/dependency-groups.ts`: supplies `RUNTIME_GROUPS`, `DEV_GROUPS`, `matchesGroup` and the `DependencyGroup` type that decide grouping.
- `scripts/docs/marker-block.ts`: supplies `applyMarkerBlocks`, which is imported here for rewriting the marked blocks.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, imported as `ROOT`.
- `scripts/cli.ts`: supplies `hasFlag` for the `--check` flag.
- `scripts/fail-script.ts`: supplies `failScript`, imported here as the script's failure helper.
- `src/infrastructure/adapters/cache.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts` are graph neighbors, but the visible content shows no direct interaction with either. The scan reads `src/` and `scripts/`, so the cache adapter can appear as an importer. Tests are excluded from the scan.

## Notes
- Test files and `tests/` directories are excluded from ownership scanning throughout.
- The import scan is regex-based. It matches `from "…"` and `require("…")` only, so other import forms, such as dynamic `import()`, are not matched by the visible pattern.
- An undeclared import is only an error when `node_modules/<root>` exists. Unresolvable specifiers are silently ignored.
- `ALIAS_PREFIXES` includes `@types`, so those specifiers are never treated as packages.
