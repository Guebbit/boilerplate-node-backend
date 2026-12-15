---
source: scripts/docs/generate-dependency-map.ts
source_sha256: 7bc5923ec2a379d34eb840ac2d8b386a6ea9779439f9331ccb79eb13611161ec
context_sha256: 6d02a8feb42bc18df986c203af211da75fc7c078eb5695eb261377158d0fb0db
generated_at: 2026-12-14T10:06:37.162159+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-dependency-map.ts

## Purpose

A `tsx` script that generates the two tables in `docs/reference/package-dependencies.md`: every `package.json` dependency grouped by purpose, plus (for packages no hand-kept group claims) the single module that imports it. It rewrites only the marker-delimited blocks in the page and leaves the surrounding prose alone. With `--check` it reports drift instead of writing, which is how `complete` runs it. The package list and importers are derived by scanning the code. Group membership and purpose text are hand-kept in `scripts/docs/dependency-groups.ts`.

## Key elements

- `checkOnly`: `hasFlag('check')`; selects report-only mode.
- `PAGE`, `RUNTIME_START/END`, `DEV_START/END`: the target page and the HTML-comment markers (`<!-- dependency-map:runtime|dev:start|end -->`) for the two generated blocks.
- `SCAN_DIRECTORIES` (`src`, `scenarios`, `scripts`) and `SCAN_FILES` (root tool configs such as `eslint.config.ts`, the `jest.config*.js` files, `.dependency-cruiser.cjs`): the production code that ownership is read from.
- `ALIAS_PREFIXES`: tsconfig path aliases (`@modules/`, `@kernel/`, and so on) that are never treated as packages.
- `PackageManifest` / `readManifest()`: reads `dependencies` and `devDependencies` names from the root `package.json`.
- `walk(directory)`: recursively lists JavaScript and TypeScript source files (including `.cjs`, `.mjs`, `.cts`, `.mts` variants), skipping `tests/` folders and `.test.`/`.spec.` files.
- `ownerOf(file)`: maps a file to `module:<name>` (for `src/modules/<name>/`), `kernel`, `domain-primitives`, `infrastructure`, `scenarios`, `scripts`, or `app`.
- `importSpecifiers(source)`: regex-extracts `from "x"` / `require("x")` specifiers, dropping relative paths and aliases.
- `packageFor`, `isBuiltin`, `packageRootOf`: resolve a specifier to a declared package (exact or subpath match), detect Node built-ins, and derive the installable root name (`@scope/pkg` kept whole).
- `undeclaredImportError`: the error built for an import that `node_modules` resolves but `package.json` doesn't declare.
- `readOwnership(packages)`: returns a `Map<package, Set<owner>>` over all scanned files.
- `soleModuleOwner(owners)`: returns the module name if the only importer is a single `src/modules/<name>/`.
- `Row`: the table row shape (`group`, `packages`, `purpose`, `readMore`).
- `groupRows(packages, groups)`: one row per hand-kept group that has at least one matching package present.
- `moduleOwnedRow(...)`: a single "Owned by a module" row for unclaimed packages with one module importer, sorted by module then package. It links to `../modules/<module>.md`.
- `ungroupedTable(...)`: an "### Ungrouped" section with a `Package | Imported from` table for packages with no group and no single module owner. It returns `''` if there are none.

## Relationships

- `scripts/docs/dependency-groups.ts`: supplies `RUNTIME_GROUPS`, `DEV_GROUPS`, `matchesGroup` and the `DependencyGroup` type, which are the hand-kept grouping data.
- `scripts/docs/marker-block.ts`: supplies `applyMarkerBlocks`, which rewrites the marker-delimited blocks in the page.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT` (imported as `ROOT`).
- `scripts/cli.ts`: supplies `hasFlag` for the `--check` flag.
- `scripts/fail-script.ts`: supplies `failScript`, imported for error reporting.
- Of the other listed neighbors (`src/infrastructure/adapters/cache.ts`, `tests/unit/scripts/mutation/ci/waves.test.ts`), the visible content shows no direct interaction. Test files are skipped by the scan, and `src/infrastructure/` files are classified as `infrastructure` owners.

## Notes

- Test files and any `tests/` directory are excluded everywhere, so test-only imports do not count as ownership.
- A package imported from code but missing from `package.json` makes `readOwnership` throw if it exists in `node_modules`. This catches transitive-only dependencies that work by accident.
- Packages with no group and no single owner are listed under "Ungrouped". The script treats this as visible but not a failure.
- The import regex is textual (`from "…"` / `require("…")`), not an AST parse. Dynamic `import()` is not matched.
- `ALIAS_PREFIXES` must be kept in sync with `tsconfig.json` paths by hand.
