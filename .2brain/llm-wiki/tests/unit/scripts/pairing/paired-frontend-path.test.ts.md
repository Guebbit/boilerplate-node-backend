---
source: tests/unit/scripts/pairing/paired-frontend-path.test.ts
source_sha256: 3058ed8b2a1086e5f61a3cb86cee44b37aca8301226c9017bbbbdbbb0187705b
context_sha256: 3c58b7c84d534c6d7c3203849128a058157e808ed5c4bf2ad002bec7fea6577c
generated_at: 2026-12-14T14:15:50.745170+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/pairing/paired-frontend-path.test.ts

## Purpose
Jest unit tests for `resolveFrontendPath` in `scripts/pairing/paired-frontend-path.ts`, which decides which frontend checkout the pairing scripts target. The tests pin the resolution order: shell `FRONTEND_PATH`, then the `.env` file, then the sibling default. They also cover two cases that are easy to break: `npm run` never loads `.env`, so the resolver reads it itself, and `.env-example` declares an empty `FRONTEND_PATH =`.

## Key elements
- `workingDirectory` — a per-test temp directory created with `mkdtempSync`. `process.cwd` is mocked to return it, so the checkout's real `.env` can't leak in.
- `writeEnvironmentFile(contents)` — writes `.env` into the temp directory.
- `sibling()` — the expected default: `DEFAULT_FRONTEND_PATH` resolved against the temp directory.
- `beforeEach` / `afterEach` — create the temp directory, mock `process.cwd`, and clear `FRONTEND_PATH`. Afterwards they restore the mocks and delete the directory.
- `describe('resolveFrontendPath')` cases:
  - Falls back to the sibling checkout when there is no shell value and no `.env`.
  - Reads `FRONTEND_PATH` from `.env`.
  - The shell value wins over `.env`.
  - A whitespace-only shell value counts as unset, so `.env` is used.
  - An empty `FRONTEND_PATH=` in `.env` counts as unset and gives the sibling default, not the working directory.
  - A relative value resolves against the working directory.
  - Nothing from `.env` is merged into `process.env`. The test checks that `PAIRED_PATH_PROBE` and `FRONTEND_PATH` stay undefined.

## Relationships
- `scripts/pairing/paired-frontend-path.ts` — the module under test. The tests import `resolveFrontendPath` and `DEFAULT_FRONTEND_PATH`.
- `tests/support/environment.ts` — supplies `setProcessEnvironment` (imported via the `@tests/environment` alias), which the tests use to set or clear `FRONTEND_PATH` in the process environment.
- `scripts/contracts/asyncapi-section-fragments.ts` — listed as a graph neighbor, but this file doesn't import or use it.

## Notes
- The header says this mirrors `<paired-frontend>/tests/unit/scripts/pairing/paired-backend-path.spec.ts` in the frontend repo. Keep the two in step.
- The resolver is imported by relative path, while the test helper uses the `@tests/environment` alias.
