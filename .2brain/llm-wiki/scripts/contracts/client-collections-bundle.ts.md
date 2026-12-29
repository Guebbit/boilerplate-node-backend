---
source: scripts/contracts/client-collections-bundle.ts
source_sha256: 2b4cdee268e195a588c83549bf71a574828bb2d46f340748b44aeeee725f5d18
context_sha256: 4b2d5c9153f5a64537844c6cdfcb698fd1bcdc9b03c71bb228a417703b9db885
generated_at: 2026-12-29T05:50:49.930819+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/client-collections-bundle.ts

## Purpose
Generates the Bruno API client collection (`contract.generated.bruno.yml` at the repo root) on demand. The output is `.gitignore`d rather than committed, because it is only read by a human about to open it and added about 1.9 MB of derived text to every contract diff. Run it with `npm run contracts:bundle -- bruno`. The file is configuration for `@guebbit/openapi-runnable-collections`, which does the traversal, example synthesis and emitting. It supplies only what this repo can answer: path ownership, seed values, and authored probes.

## Key elements
- `COLLECTION_TOOLS` (`['bruno']`): the tools a collection is generated for. The library also supports Insomnia, Postman and Mockoon.
- `COLLECTION_NAME` (`'Boilerplate API'`): the name the collection carries.
- `sections()`: builds one folder per module from `SECTION_ORDER` and `sectionPaths(name)`. It drops modules that own no paths, such as the components-only `access`.
- `baseValues` (`ValueSources`): the foundation's value table, built from `SUBJECTS` in `scenarios/subjects.ts`.
  - `byProperty` fills ids, credentials and a few defaults.
  - `byOperation` gives `POST /account/login` the admin's credentials and `POST /account/signup` the user's.
  - `byFormat` supplies the email and password formats.
  - `pathParam` resolves `locale` and `id`. An `id` under `/users` gets the seeded user's id, and any other `id` gets the admin's.
  - `tokens` are the `{{seedAdmin*}}` and `{{seedUser*}}` placeholders that probes can use.
- `readCollectionValues(loaded)`: narrows a loaded module to its `collectionValues` export. It throws if the export is missing.
- `loadModuleValues()`: a memoised directory scan that dynamically imports every `scenarios/values/*.ts` in sorted order.
- `loadValues()`: merges the module values into `baseValues`. Foundation entries win for `byProperty` and `tokens`. For `pathParam`, module resolvers are asked first, then the foundation's.
- `modulesDeclaringProbes(modulesRoot = MODULES_ROOT)` (exported): lists module folders that have a `probes.ts`, via `modulesWith`.
- `hasProbes`: a type guard for a module exporting a `probes` array.
- `loadProbes()`: a memoised dynamic import of each module's `probes.ts`, returned as a name-to-`Probe[]` record. It throws if a module has no `probes` array.
- `generate()`: runs `generateCollections` with the probes and values and loads the spec with `loadSpec` from the repo root. It is deliberately not memoised.

## Relationships
- `./openapi-bundle`: supplies `SECTION_ORDER` and `sectionPaths`, so path ownership comes from the module contracts and is never restated.
- `../modules-on-disk`: supplies `REPO_ROOT`, `MODULES_ROOT` and `modulesWith`, used for the probe and values discovery.
- `scenarios/subjects` and `scenarios/collection-values`: the seed credentials and ids, and the `CollectionValues` type.
- `bundle-registry.ts`: a new tool needs its own bundle entry there, plus a `.gitignore` line. `scripts/contracts/build-bundles.ts` generates from `openapi.yaml` in its phase 2.
- Tests: `contract-bundles.test.ts`, `client-collections-values.test.ts` and `new-module-needs-nothing.test.ts` cover this area. The excerpt does not show what each asserts.

## Notes
- It reads only ids and credentials from `scenarios/`. It cannot import a module's own fixtures, such as `scenarios/notes.ts`, because they pull in `@modules/*` code and the generated `@api/` client. That would create the same cycle `openapi-bundle.ts` avoids. As a result, titles, prices and descriptions fall back to type- and format-shaped defaults.
- Login is deliberately bound to the admin's credentials. A narrower token would make every admin-only request in the collection return 403.
- Probes (`probes.ts`) cover requests that prove the API rejects things, which a spec cannot express.
- Probes and module values are memoised because they are source and cannot change mid-run. `generate()` is not memoised, because `build-bundles.ts` writes `openapi.yaml` in phase 1 and a cached result could predate it.
- Module values and probes are found by directory scan, so adding or deleting a module needs no edit here.
