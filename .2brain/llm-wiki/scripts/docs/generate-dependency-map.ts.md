---
source: scripts/docs/generate-dependency-map.ts
source_sha256: 281208e4feacf18bca5c03c4ef864343d1cc46022cfbc6b4245ee5d23252512a
context_sha256: 6d02a8feb42bc18df986c203af211da75fc7c078eb5695eb261377158d0fb0db
generated_at: 2026-12-29T05:52:47.122634+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-dependency-map.ts

## Purpose
A `tsx` script that generates the two tables in `docs/reference/package-dependencies.md`: every `package.json` dependency grouped by purpose, and, for packages no hand-kept group claims, the single module that imports them. It rewrites marker-delimited blocks in the page and leaves the surrounding prose untouched. With `--check` it reports drift instead of writing, which is what `complete` runs. Ownership is derived by scanning the code, so it isn't a hand-kept copy that can go stale.

## Key elements
- **Marker constants** (`RUNTIME_START/END`, `DEV_START/END`): the `<!-- dependency-map:runtime|dev:start|end -->` comments bounding the generated blocks.
- **`SCAN_DIRECTORIES` / `SCAN_FILES`**: the production code scanned (`src`, `scenarios`, `scripts`) plus root tool configs (eslint, orval, jest configs, `.dependency-cruiser.cjs`). Tests are excluded.
- **`ALIAS_PREFIXES`**: tsconfig path aliases (`@modules/`, `@kernel/`, and so on) that are never treated as packages.
- **`readManifest`**: reads `package.json` `dependencies` and `devDependencies` (names only).
- **`walk`**: recursively lists source files, skipping `tests/` folders and `.test.`/`.spec.` files.
- **`ownerOf`**: maps a file to an owner: `module:<name>` for `src/modules/<name>/`, or `kernel`, `domain-primitives`, `infrastructure`, `scenarios`, `scripts`, or `app`.
- **`importSpecifiers`**: regex-extracts `from "x"` and `require("x")` targets, dropping relative paths and aliases.
- **`packageFor`, `isBuiltin`, `packageRootOf`**: resolve a specifier to a declared package, detect Node built-ins, and compute the installable package name.
- **`undeclaredImportError` / `readOwnership`**: build a package → set-of-owners map. They throw if a file imports something present in `node_modules` but not declared in `package.json`.
- **`soleModuleOwner`**: returns the module name when a package's only importer is one `src/modules/<name>/`.
- **`groupRows`**: rows for the hand-kept groups that have at least one present package.
- **`moduleOwnedRow`**: one "Owned by a module" row for ungrouped packages with a single module owner. It is sorted by module then package, with links to `../modules/<module>.md`.
- **`ungrouped` / `ungroupedError`**: find packages with no group and no sole module owner, and build the error telling the user to add them to `scripts/docs/dependency-groups.ts` or uninstall them.
- **`renderTable`**: renders one half of the page (runtime or dev) as a markdown table. Its body is beyond the visible part of the file.

## Relationships
- `scripts/docs/dependency-groups.ts`: supplies `RUNTIME_GROUPS`, `DEV_GROUPS`, `matchesGroup` and the `DependencyGroup` type. This is the hand-kept group and purpose data.
- `scripts/docs/marker-block.ts`: supplies `applyMarkerBlocks`, which is imported for rewriting or checking the marker blocks in the page.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, used as `ROOT`.
- `scripts/cli.ts`: supplies `hasFlag`, used for `--check`.
- `scripts/fail-script.ts`: supplies `failScript`, imported for failing the script.

## Notes
- A package with no group and no single importing module stops the run, and the error names each one. A dependency must have its reason written down.
- A package imported only from one module needs no entry in `dependency-groups.ts`.
- Import detection is regex-based, so it only sees `from "…"` and `require("…")` forms.
- The undeclared-import check only fires when the package folder exists in `node_modules`. It guards against imports that work only because another dependency pulls them in transitively.
