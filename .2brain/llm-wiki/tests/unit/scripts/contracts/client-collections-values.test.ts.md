---
source: tests/unit/scripts/contracts/client-collections-values.test.ts
generated_at: 2026-12-14T09:21:05.325025+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/client-collections-values.test.ts

## Purpose
Unit test for the values that the generated API client collection (the `bruno` output) puts into a request. It checks that the foundation's own values come first and that each `scenarios/values/<module>.ts` file adds to them. The test builds a scratch repo root so that what appears in the generated document is exactly what the loader found.

## Key elements
- `roots` – list of scratch directories created during the run. `afterAll` removes them.
- `ROOT_CONTRACT` – a one-path OpenAPI 3.1 document. `POST /samples` (`createSample`) requires a body with `sampleName` and `email`. The root document owns the path, so no module folder is needed.
- `jest.mock('scripts/modules-on-disk')` – keeps the real module but overrides `REPO_ROOT` with a fresh temp directory (containing `shared/contracts`) and makes `modulesWith` return `[]`, so no module has probes.
- `collection(files)` – helper that:
  - resets the module registry, because the loader remembers what it found;
  - re-imports `REPO_ROOT`, writes the contract to `shared/contracts/openapi.root.yaml` and `openapi.yaml`, and writes any given files into `scenarios/values/`;
  - returns `collectionContent('bruno')`.
- Test 1 – values files merge in name order, and a later file wins (in the test, the file sorted last overrides the earlier one for `sampleName`).
  - A non-`.ts` file (`notes.md`) is ignored.
  - The foundation answers `email` itself, so a module cannot override it.
- Test 2 – with no values folder, the document holds only the foundation's values. It asserts the folder does not exist, `createSample` is present, and the foundation's email value is used.

## Relationships
- `scenarios/subjects.ts` – supplies `SUBJECTS`, whose `user.email` is the foundation value the tests expect in the output.
- `scripts/contracts/client-collections-bundle.ts` – the unit under test, reached only through `collectionContent`.
- `scripts/modules-on-disk.ts` – partially mocked to redirect `REPO_ROOT` and return no modules.
- `scripts/db/index-sync.ts` and `src/infrastructure/adapters/orphaned-images.ts` – graph neighbors that this file does not import or reference directly.

## Notes
- Each case builds its own scratch root. `jest.resetModules()` plus dynamic imports give the bundle a fresh load each time.
- Values files are plain TS text that exports `collectionValues` with a `byProperty` map.
- Test 1 uses substring checks on the document: the winning value is present, the overridden value and the module's attempted email are absent.
