---
source: scripts/docs/generate-dependency-map.ts
source_sha256: 7bc5923ec2a379d34eb840ac2d8b386a6ea9779439f9331ccb79eb13611161ec
context_sha256: 6d02a8feb42bc18df986c203af211da75fc7c078eb5695eb261377158d0fb0db
generated_at: 2026-12-14T07:16:49.621164+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-dependency-map.ts

## Purpose

A `tsx` script that generates the two tables in `docs/reference/package-dependencies.md`: every `package.json` dependency grouped by purpose, plus, for packages no hand-kept group claims, the single module that imports it. It rewrites only the marker-delimited blocks in the page and leaves the surrounding prose alone. With `--check` it reports drift instead of writing, which is what the `complete` run uses.

The package list and importer data are derived by scanning source. The group assignment and one-line purposes are hand-kept in `scripts/docs/dependency-groups.ts`.

## Key elements

- `checkOnly`: `hasFlag('check')`; switches between drift-reporting and rewriting.
- `PAGE`, `RUNTIME_START/END`, `DEV_START/END`: the target page and the HTML-comment markers (`<!-- dependency-map:runtime|dev:start|end -->`) for the two generated blocks.
- `SCAN_DIRECTORIES` (`src`, `scenarios`, `scripts`) and `SCAN_FILES` (root tool configs such as `eslint.config.ts`, `orval.config.ts`, the `jest.config*.js` files and `.dependency-cruiser.cjs`): the production code scanned for imports.
- `ALIAS_PREFIXES`: tsconfig path aliases (`@modules/`, `@kernel/` and so on) that are never treated as packages.
- `PackageManifest` / `readManifest()`: reads `dependencies` and `devDependencies` names from `package.json`.
- `walk()`: recursively lists JavaScript and TypeScript source files (matching `\.[cm]?[jt]s`), skipping `tests/` directories and `.test.`/`.spec.` files.
- `ownerOf()`: coarsens a file to an owner: `module:<name>` for `src/modules/<name>/`, otherwise `kernel`, `domain-primitives`, `infrastructure`, `scenarios`, `scripts` or `app`.
- `importSpecifiers()`: regex-extracts `from "x"` / `require("x")` targets, dropping relative paths and aliases.
- `packageFor()`, `isBuiltin()`, `packageRootOf()`: map a specifier to a declared package, detect Node built-ins, and find the installable package root (`@scope/pkg` kept whole).
- `undeclaredImportError()`: builds the error for an import that resolves in `node_modules` but is not declared in `package.json`.
- `readOwnership()`: returns a `Map<package, Set<owner>>` across all scanned files. It throws if a file imports a package that exists in `node_modules` but is not declared.
- `soleModuleOwner()`: returns the module name when a package's only importer is a single `src/modules/<name>/`.
- `Row`: table row shape (`group`, `packages`, `purpose`, `readMore`).
- `groupRows()`: rows for hand-kept groups that have at least one package present in this half of the manifest.
- `moduleOwnedRow()`: one "Owned by a module" row for ungrouped packages with a single module owner, sorted by module then package, linking to `../modules/<module>.md`.
- `ungroupedTable()`: an "### Ungrouped" table (package, imported-from) for packages with no group and no single owner. It returns an empty string if there are none.

## Relationships

- `scripts/docs/dependency-groups.ts`: supplies `RUNTIME_GROUPS`, `DEV_GROUPS`, `matchesGroup` and the `DependencyGroup` type, which are the hand-kept side of the mapping.
- `scripts/docs/marker-block.ts`: provides `applyMarkerBlocks`, imported for rewriting or checking the marked regions of the page.
- `scripts/modules-on-disk.ts`: provides `REPO_ROOT`, used as `ROOT` for all paths.
- `scripts/cli.ts`: provides `hasFlag` for parsing `--check`.
- `scripts/fail-script.ts`: provides `failScript`, imported for failing the script.

## Notes

- Tests and `.test.`/`.spec.` files are excluded throughout, so test-only usage never counts as ownership.
- "Ungrouped" is deliberately visible but not a build failure ("less policing").
- A package that is both unclaimed by any group and has multiple importers needs a new row in `scripts/docs/dependency-groups.ts`, or a rule change in this file.
- Import detection is regex-based, not AST-based.
