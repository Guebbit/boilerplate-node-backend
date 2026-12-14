---
source: scripts/contracts/client-collections-bundle.ts
source_sha256: 2b4cdee268e195a588c83549bf71a574828bb2d46f340748b44aeeee725f5d18
context_sha256: 1d1fc26d1c27d7d709c233e30381165bcfefa87404b27de6e69f0c50e11dbbdc
generated_at: 2026-12-14T07:09:58.954709+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/client-collections-bundle.ts

## Purpose
Generates the Bruno API client collection on demand via `npm run contracts:bundle -- bruno`. The output is `.gitignore`d, not committed, because it is derived text that would add ~1.9 MB to every contract diff. The traversal, example synthesis and emitters live in `@guebbit/openapi-runnable-collections`. This file is only configuration: the three things specific to this repo, namely path ownership, example values and authored probes.

## Key elements
- `COLLECTION_TOOLS` (`['bruno']`): tools to generate for. The library also supports Insomnia, Postman and Mockoon.
- `COLLECTION_NAME` (`'Boilerplate API'`): the name the collection carries.
- `sections()`: one folder per module in `SECTION_ORDER`, with the paths from `sectionPaths(name)`. Modules that own no paths, such as the components-only `access`, are dropped.
- `baseValues` (`ValueSources`): the foundation's value table.
  - `byProperty`: ids and credentials from `SUBJECTS`, plus a few literals (`locale`, `page`, `pageSize` and similar).
  - `byOperation`: `POST /account/login` uses the **admin** credentials, so admin-only requests don't 403. `POST /account/signup` uses the seeded user.
  - `byFormat`: email and password.
  - `pathParam`: `locale` becomes `en`. `id` becomes the user id for `/users…` paths and the admin id otherwise.
  - `tokens`: `seedAdmin*` and `seedUser*` values that probes can reference as `{{token}}`.
- `readCollectionValues(loaded)`: narrows an imported module to its `collectionValues` export. It throws if the export is missing.
- `loadModuleValues()`: memoised scan of `scenarios/values/*.ts`, loaded with dynamic `import()` in sorted order.
- `loadValues()`: merges every module's `byProperty`, `tokens` and `pathParam` into `baseValues`. Base entries win on `byProperty` and `tokens`. For `pathParam`, module resolvers are asked first and the base answers whatever none of them claims.
- `modulesDeclaringProbes(modulesRoot?)` (exported): lists module folders containing a `probes.ts`, via `modulesWith`. It defaults to `MODULES_ROOT`, so tests can pass a scratch tree.
- `hasProbes`: type guard for a `probes` array export.
- `loadProbes()`: memoised dynamic import of each module's `probes.ts`, returning `Record<moduleName, Probe[]>`. It throws if the export is missing.
- `generate()`: runs `generateCollections` with the probes and values, and calls `loadSpec` on a path under `REPO_ROOT`. The visible part of the file stops mid-call, so the rest is not described here.

## Relationships
- `scripts/contracts/openapi-bundle.ts`: provides `SECTION_ORDER` and `sectionPaths`, which decide which module owns which path.
- `scenarios/subjects.ts`: `SUBJECTS` supplies the seeded admin and user credentials and ids used in `baseValues`.
- `scenarios/collection-values.ts`: provides the `CollectionValues` type that each `scenarios/values/<module>.ts` file is narrowed to.
- `scripts/modules-on-disk.ts`: provides `REPO_ROOT`, `MODULES_ROOT` and `modulesWith`, used for the directory scans.
- `scripts/contracts/bundle-registry.ts`: the header says a new tool needs a bundle entry here as well as in `COLLECTION_TOOLS`.
- Tests: `tests/cross-cutting/contract-bundles.test.ts`, `tests/unit/scripts/contracts/client-collections-values.test.ts` and `tests/unit/scripts/modules/new-module-needs-nothing.test.ts` exercise the bundle, the value merging and module auto-discovery.

## Notes
- Only ids and credentials are real. Realistic titles, prices and descriptions are out of reach, because importing module fixtures such as `scenarios/notes.ts` would pull in `@modules/*` and the generated `@api/` client. That is the same cycle `openapi-bundle.ts` avoids by not importing `enabledModules`.
- Probes cover what a spec cannot express: requests that prove the API rejects things, such as a bogus token.
- Values and probes are memoised, since they are source and cannot change mid-run. `generate()` is deliberately not memoised: `build-bundles.ts` writes `openapi.yaml` in phase 1 and generates from it in phase 2, so a cache could hold a result taken before the contract existed.
- Modules are auto-discovered, so adding or deleting a module's `probes.ts` or `scenarios/values/<module>.ts` needs no edit here.
- Dynamic imports use computed paths, since the set of files is only known after the scan.
- Adding another tool means editing `COLLECTION_TOOLS`, `bundle-registry.ts` and `.gitignore`.
