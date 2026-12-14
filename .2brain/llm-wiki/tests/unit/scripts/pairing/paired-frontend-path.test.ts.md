---
source: tests/unit/scripts/pairing/paired-frontend-path.test.ts
source_sha256: 3058ed8b2a1086e5f61a3cb86cee44b37aca8301226c9017bbbbdbbb0187705b
context_sha256: 3c58b7c84d534c6d7c3203849128a058157e808ed5c4bf2ad002bec7fea6577c
generated_at: 2026-12-14T09:30:34.183314+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/pairing/paired-frontend-path.test.ts

## Purpose
Jest unit tests for `resolveFrontendPath` in `scripts/pairing/paired-frontend-path.ts`, which decides which frontend checkout the pairing scripts target. The tests pin the resolution order: shell `FRONTEND_PATH`, then the working directory's `.env`, then the sibling default. They also cover the cases that are easy to break: `npm run` never loads `.env`, and `.env` files copied from `.env-example` declare an empty `FRONTEND_PATH =`.

## Key elements
- `workingDirectory`: a per-case temp directory, created with `mkdtempSync`. `process.cwd` is mocked to return it, so the checkout's real `.env` never leaks in.
- `writeEnvironmentFile(contents)`: writes the temp directory's `.env`.
- `sibling()`: the expected default, `path.resolve(workingDirectory, DEFAULT_FRONTEND_PATH)`.
- `beforeEach` / `afterEach`: set up the temp directory, the `cwd` mock and an unset `FRONTEND_PATH`. They restore mocks and delete the directory afterwards.
- `describe('resolveFrontendPath')` cases:
  - Falls back to the sibling checkout when there is no shell value and no `.env`.
  - Reads `FRONTEND_PATH` from `.env`.
  - A shell value wins over `.env`.
  - A whitespace-only shell value is treated as unset, so `.env` is used.
  - An empty `FRONTEND_PATH=` in `.env` is treated as unset. The result is the sibling default, not the working directory.
  - A relative value is resolved against the working directory.
  - Reading `.env` does not merge anything into `process.env`, neither `PAIRED_PATH_PROBE` nor `FRONTEND_PATH`.

## Relationships
- Tests `resolveFrontendPath` and `DEFAULT_FRONTEND_PATH`, imported from `scripts/pairing/paired-frontend-path.ts` by relative path.
- Uses `setProcessEnvironment` from `tests/support/environment.ts`, imported through the `@tests/environment` alias, to set or clear `FRONTEND_PATH` in the environment before each case.
- `scripts/contracts/asyncapi-section-fragments.ts` is a graph neighbor, but this file has no visible interaction with it.

## Notes
- The header says this file mirrors `<paired-frontend>/tests/unit/scripts/pairing/paired-backend-path.spec.ts`, the same test for the other side of the pairing. Changes to the resolution contract likely need to be made in both.
- Tests use real temp files and a mocked `process.cwd` rather than mocking `fs`.
