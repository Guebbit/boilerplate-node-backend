---
source: scripts/contracts/client-collections-bundle.ts
source_sha256: 2b4cdee268e195a588c83549bf71a574828bb2d46f340748b44aeeee725f5d18
context_sha256: 4b2d5c9153f5a64537844c6cdfcb698fd1bcdc9b03c71bb228a417703b9db885
generated_at: 2026-12-29T05:04:12.650624+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/client-collections-bundle.ts

## Purpose
Generates the Bruno API client collection (`contract.generated.bruno.yml` at the repo root) from the repo's OpenAPI contract. The file is generated on demand and gitignored, because committing roughly 1.9 MB of derived text bloated every contract diff. Run it with `npm run contracts:bundle -- bruno`. It is configuration only. The traversal, example synthesis and emitters live in `@guebbit/openapi-runnable-collections`. This file supplies the three repo-specific inputs: module-to-path ownership, seeded values, and authored probes.

## Key elements
- `COLLECTION_TOOLS` is `['bruno']`. The library can also emit Insomnia, Postman and Mockoon.
- `COLLECTION_NAME` is `'Boilerplate API'`.
- `sections()` builds one folder per module from `SECTION_ORDER` and `sectionPaths(name)`. It drops modules that own no paths, such as the components-only `access`.
- `baseValues` is the foundation `ValueSources` table, filled from `SUBJECTS` (`scenarios/subjects.ts`):
  - `byProperty` gives usable credentials and ids, plus a few defaults (`locale`, `page`, `pageSize`).
  - `byOperation` makes `POST /account/login` use the admin's credentials, so admin-only requests don't return 403. It also overrides `POST /account/signup`.
  - `byFormat` supplies the email and password formats.
  - `pathParam` resolves `locale` and `id`. Paths under `/users` get the user id, and anything else gets the admin id.
  - `tokens` holds the `{{seedAdmin*}}` and `{{seedUser*}}` tokens that probes can reference.
- `readCollectionValues(loaded)` narrows an imported module to its `collectionValues` export. It throws if the export is missing.
- `loadModuleValues()` is memoised. It scans `scenarios/values/*.ts`, sorts the files, and dynamically imports each one.
- `loadValues()` merges every module's `byProperty`, `tokens` and `pathParam` into `baseValues`. Base entries win on `byProperty` and `tokens`. For `pathParam`, module resolvers are asked first and the base resolver answers last.
- `modulesDeclaringProbes(modulesRoot = MODULES_ROOT)` is exported. It returns the module folders that contain a `probes.ts`, via `modulesWith`.
- `hasProbes` is a type guard that checks for a `probes` array.
- `loadProbes()` is memoised. It dynamically imports each module's `probes` and returns a name-to-`Probe[]` record. It throws if a module's `probes.ts` has no `probes` array.
- `generate()` runs `generateCollections` with the loaded probes and values, using `loadSpec` on a file under `REPO_ROOT`. The rest of the file is not visible here.

## Relationships
- `openapi-bundle.ts` supplies `SECTION_ORDER` and `sectionPaths`, which define the folders and their paths. The header says this file must not import `enabledModules` from it, to avoid an import cycle.
- `modules-on-disk.ts` supplies `REPO_ROOT`, `MODULES_ROOT` and `modulesWith`, which are used for the probe discovery and the `scenarios/values` scan.
- `bundle-registry.ts` is where a new tool needs its own bundle entry, per the header comment.
- The tests are `tests/cross-cutting/contract-bundles.test.ts`, `tests/unit/scripts/contracts/client-collections-values.test.ts` and `tests/unit/scripts/modules/new-module-needs-nothing.test.ts`. They cover the bundle, its values, and the rule that adding a module needs no edit here.
- `scripts/contracts/build-bundles.ts` is named in a comment as the caller that writes `openapi.yaml` in phase 1 and generates collections from it in phase 2.

## Notes
- `generate()` is deliberately not memoised. The contract is rewritten in phase 1 of `build-bundles.ts`, so a cached result could predate the contract it claims to derive from. Probes and values are memoised because they are source files and cannot change mid-run.
- Only ids and credentials are real seed data. Titles, prices and descriptions fall back to type- and format-shaped defaults. Importing module fixtures (`scenarios/notes.ts` and the like) would pull in `@modules/*` and the generated `@api/` client, which creates an import cycle.
- Probes cover requests that prove the API rejects things, which a spec cannot express. A module with no probes is not an error.
- Modules are discovered by directory scan, so adding or deleting a module needs no edit to this file.
- The dynamic `import()` calls use computed paths, since the set of modules is only known after the scan.
