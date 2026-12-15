---
source: scripts/contracts/client-collections-bundle.ts
source_sha256: 2b4cdee268e195a588c83549bf71a574828bb2d46f340748b44aeeee725f5d18
context_sha256: 1d1fc26d1c27d7d709c233e30381165bcfefa87404b27de6e69f0c50e11dbbdc
generated_at: 2026-12-14T09:59:29.884701+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/client-collections-bundle.ts

## Purpose
Generates the Bruno API client collection from the repo's OpenAPI contract. It writes a gitignored root-level Bruno collection file, produced on demand (`npm run contracts:bundle -- bruno`) so ~1.9 MB of derived text stays out of contract diffs. The traversal, example synthesis and emitters live in `@guebbit/openapi-runnable-collections`. This file only supplies repo-specific configuration: path ownership, example values, and probes.

## Key elements
- `COLLECTION_TOOLS` — tools to generate for (currently only `'bruno'`). The library also supports Insomnia, Postman and Mockoon.
- `COLLECTION_NAME` — `'Boilerplate API'`.
- `sections()` — one folder per module, built from `SECTION_ORDER` and `sectionPaths(name)`. Modules that own no paths (e.g. `access`) are dropped.
- `baseValues` (`ValueSources`) — foundation-level example values. All of them are ids and credentials taken from `SUBJECTS`, or small literals.
  - `byProperty` supplies values by property name (email, password, userId, page, and so on).
  - `byOperation` overrides the bodies of `POST /account/login` (admin credentials, so admin-only requests don't 403) and `POST /account/signup`.
  - `byFormat` supplies email and password values by format.
  - `pathParam` resolves `locale` and `id`. `id` resolves to the user id under `/users` and to the admin id elsewhere.
  - `tokens` holds the `{{seedAdmin*}}` and `{{seedUser*}}` placeholders that probes can reference.
- `readCollectionValues(loaded)` — narrows an imported `scenarios/values/<module>.ts` to its `collectionValues` export. It throws if the export is missing.
- `loadModuleValues()` — memoised. Scans `scenarios/values/*.ts` (sorted) and dynamically imports each one.
- `loadValues()` — merges every module's `byProperty`, `tokens` and `pathParam` into `baseValues`. Foundation entries win for `byProperty` and `tokens`. For `pathParam`, module resolvers are asked first and the foundation answers whatever none of them claims.
- `modulesDeclaringProbes(modulesRoot?)` — exported. Lists the module folders that contain a `probes.ts` (via `modulesWith`). The root argument is overridable so tests can use a scratch tree.
- `hasProbes` — type guard for a `probes` array export.
- `loadProbes()` — memoised. Dynamically imports each module's `probes.ts` and returns a map of module name to `Probe[]`. It throws if a `probes.ts` has no `probes` array.
- `generate()` — runs `generateCollections` with the loaded probes and values. It is deliberately not memoised and starts from `loadSpec(path.join(REPO_ROOT, 'o…`. The remainder of the file is not shown here.

## Relationships
- `scripts/contracts/openapi-bundle.ts` — provides `SECTION_ORDER` and `sectionPaths`, which determine module folders and path ownership. The header notes that this file avoids importing `enabledModules` for the same import-cycle reason that file does.
- `scenarios/subjects.ts` — `SUBJECTS` supplies the seeded admin and user credentials and ids used in `baseValues`.
- `scenarios/collection-values.ts` — supplies the `CollectionValues` type that each `scenarios/values/<module>.ts` must satisfy.
- `scripts/modules-on-disk.ts` — supplies `REPO_ROOT`, `MODULES_ROOT` and `modulesWith`, used for file discovery.
- `scripts/contracts/bundle-registry.ts` — registers the bundle. A new tool needs an entry there, plus a `.gitignore` line.
- `tests/unit/scripts/contracts/client-collections-values.test.ts` and `tests/cross-cutting/contract-bundles.test.ts` — the neighbor tests for this file's values and the generated bundles.
- `tests/unit/scripts/modules/new-module-needs-nothing.test.ts` — guards the "no edit needed here" property: modules are discovered by directory scan, not listed.

## Notes
- Values may only be ids and credentials. This file cannot import a module's own fixtures (`scenarios/notes.ts` and the like), because those pull in `@modules/*` code, which imports the generated `@api/` client, and that creates a cycle.
- Probes cover requests that prove the API rejects things. A spec only declares valid calls, so these cannot be derived from it.
- Both loaders memoise because their inputs are source files and cannot change mid-run. `generate()` is not memoised because `build-bundles.ts` writes `openapi.yaml` in phase 1 and generates from it in phase 2.
- Module files are loaded by dynamic `import()` of computed paths, under tsx and ts-jest.
- To add a tool, add its name to `COLLECTION_TOOLS`, give it a bundle in `bundle-registry.ts`, and add a `.gitignore` line.
