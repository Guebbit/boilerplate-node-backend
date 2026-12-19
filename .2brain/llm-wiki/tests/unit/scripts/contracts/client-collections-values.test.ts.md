---
source: tests/unit/scripts/contracts/client-collections-values.test.ts
source_sha256: 7341cf0395aea829d2f6f38967a7fa1c64901213177dd00eb3eb47ceab662600
context_sha256: 87a43a849c402290b6f1359871ff045f10a0acb7d23a86256c6031f0709366e1
generated_at: 2026-12-19T04:48:31.912848+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/client-collections-values.test.ts

## Purpose
Unit test for the values that the generated API client collection puts in a request. It checks the foundation's own table first, then what each `scenarios/values/<module>.ts` file adds under it. The test goes through `collectionContent('bruno')` from `client-collections-bundle.ts`, so it exercises the loader only through its public entry point.

## Key elements
- `ROOT_CONTRACT`: a one-path OpenAPI 3.1 document. `POST /samples` (`createSample`) has a body that requires `sampleName` and `email`. The values decide what goes into those fields.
- `jest.mock('.../scripts/modules-on-disk')`: keeps the real module but overrides `REPO_ROOT` with a fresh temp directory (`collection-values-*`) containing `shared/contracts`. It also overrides `modulesWith` to return `[]`, so no module has probes.
- `collection(files)`: calls `jest.resetModules()`, re-imports the mocked `REPO_ROOT`, and records it in `roots`. It writes `ROOT_CONTRACT` to `shared/contracts/openapi.root.yaml` and `openapi.yaml`. If any files are given, it creates `scenarios/values/` and writes them there. It then imports the bundle and returns `collectionContent('bruno')`.
- `roots` and `afterAll`: collect every scratch root and delete them after the run.
- Test "merges the files in name order…": two values files, each exporting `collectionValues.byProperty`, and a non-`.ts` `notes.md` are written. It asserts that:
  - The later file by name wins for `sampleName`, because later files override earlier ones.
  - `email` still comes from the foundation, and a module cannot override it.
  - The `.md` file is ignored.
- Test "gives only the foundation's values when there is no values folder": asserts the folder is not created, and that the document still contains `createSample` and the foundation's `email` value.

## Relationships
- `scenarios/subjects.ts`: provides `SUBJECTS`, imported to supply the foundation `email` value the assertions expect to appear.
- `scripts/contracts/client-collections-bundle.ts`: the module under test. It is dynamically imported after each reset, and only `collectionContent` is called.
- `scripts/modules-on-disk.ts`: partly mocked, with `REPO_ROOT` and `modulesWith` replaced and everything else kept from the real file.
- `scripts/db/index-sync.ts` and `src/infrastructure/adapters/orphaned-images.ts`: not imported or referenced in this file.

## Notes
- The bundle's loader caches what it finds. That is why each case calls `jest.resetModules()` and re-imports it.
- The `jest.mock` factory runs when the module is first loaded and creates one temp directory. `collection` then writes into that directory and tracks it for cleanup.
- Each case writes into the `REPO_ROOT` of the freshly re-imported mocked module. The second test reads it back with `roots.at(-1)`.
