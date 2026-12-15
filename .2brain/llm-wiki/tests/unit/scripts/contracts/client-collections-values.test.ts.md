---
source: tests/unit/scripts/contracts/client-collections-values.test.ts
generated_at: 2026-12-14T14:06:29.466767+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/client-collections-values.test.ts

## Purpose
Unit test for how the generated API client collection (the `bruno` output) picks the values it puts in a request. It checks that the foundation's own values come first and that each `scenarios/values/<module>.ts` file adds values under them. It goes through `collectionContent`, the single entry point that the loader sits behind, and runs against a scratch repo root.

## Key elements
- `roots`: list of scratch directories created during the run. `afterAll` removes them.
- `ROOT_CONTRACT`: a one-path OpenAPI 3.1 document (`POST /samples`, operationId `createSample`). The request body requires `sampleName` and `email`, and the values decide what goes in them.
- `jest.mock('scripts/modules-on-disk')`: keeps the real module but sets `REPO_ROOT` to a fresh temp directory with `shared/contracts/`, and makes `modulesWith` return `[]`. No module therefore has probes.
- `collection(files)`: calls `jest.resetModules()` because the loader caches what it found. It then writes the contract to `shared/contracts/openapi.root.yaml` and `openapi.yaml`, writes the given files into `scenarios/values/` (the folder is made only when files are given), and returns `collectionContent('bruno')`.
- Test 1: values files merge in name order, and a later file wins. Files that are not `.ts` (such as `notes.md`) are ignored. The foundation's `email` (`SUBJECTS.user.email`) cannot be overridden by a module.
- Test 2: with no values folder, the document contains only the foundation's values (`createSample` and `SUBJECTS.user.email`), and the folder is confirmed absent.

## Relationships
- `scenarios/subjects.ts`: exports `SUBJECTS`, which the test imports; the assertions use `SUBJECTS.user.email` as the foundation value to look for.
- `scripts/contracts/client-collections-bundle.ts`: the code under test. The test imports `collectionContent` from it.
- `scripts/modules-on-disk.ts`: partly mocked, so `REPO_ROOT` points at the scratch tree and `modulesWith` returns nothing.
- `scripts/db/index-sync.ts` and `src/infrastructure/adapters/orphaned-images.ts`: neighbors in the dependency graph. The test file does not import or reference them directly.

## Notes
- The mock factory creates the temp directory when the mock is built. `collection` re-imports `modules-on-disk` after each reset and records that `REPO_ROOT` for cleanup.
- The test writes two values files into the scratch `scenarios/values/` folder. The assertion that the first file's `sampleName` value is absent relies on the later file overriding it.
