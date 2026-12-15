---
source: src/infrastructure/config/dotenv.ts
source_sha256: ff7cf74f2aac57f7a94decc761a628b0f70883c1182262458bafa9a11d0736f1
context_sha256: 99687f926b9ffdfa909dfe31604fc6311493b86afeaced73f0e18802cd7ad50c
generated_at: 2026-12-14T10:37:26.663765+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/dotenv.ts

## Purpose
A side-effect-only module that loads `.env` from the working directory into `process.env` and then tells the config store to re-read the environment. Entry points import it first so the store never freezes a snapshot of `process.env` that lacks `.env` values.

## Key elements
- `import 'dotenv/config'`: loads `.env` into `process.env`. Variables already set in the shell are not overridden (dotenv's own rule).
- `refreshEnvironment()` (imported from `./store`): called immediately after loading. It re-takes the environment in case the store had already read `process.env` before this module ran.
- The file has no exports of its own.

## Relationships
- `store.ts`: the only direct dependency. `dotenv.ts` calls its `refreshEnvironment()` to resync the store after `.env` loads.
- Entry points and scripts (`src/main.ts`, `src/app.ts`, `scenarios/*`, `scripts/db/*`, `scripts/ops/*`, `src/modules/access/scripts/bootstrap-access.ts`, `src/modules/account/scripts/refresh-breached-passwords.ts`): these are graph neighbors that depend on this module. They import it for its side effect so `.env` values are in place before configuration is read.

## Notes
- Import order matters. Import this module first in an entry point, so `.env` is loaded before anything else reads the config.
- The store reads `process.env` once. The `refreshEnvironment()` call covers the case where it was read before `.env` was loaded.
- The source file points to `docs/operate/configuration.md#read-once-override-on-top` for more on the configuration model.
