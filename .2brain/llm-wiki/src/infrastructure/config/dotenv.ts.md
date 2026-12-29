---
source: src/infrastructure/config/dotenv.ts
source_sha256: ff7cf74f2aac57f7a94decc761a628b0f70883c1182262458bafa9a11d0736f1
context_sha256: 8665de0388ceb9f5531f1e48b7db4d031f40127da172d6959333723d4424ecb6
generated_at: 2026-12-29T05:16:42.821337+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/dotenv.ts

## Purpose
A side-effect-only module that loads `.env` from the working directory into `process.env`, then tells the config store to re-read the environment. Entry points import it first so the store never freezes a snapshot of `process.env` that is missing `.env` values.

## Key elements
- `import 'dotenv/config'`: loads `.env` into `process.env`. Per dotenv's own rule, it never overrides a variable the shell already set.
- `refreshEnvironment()` (from `./store`): called immediately after the load. The store may already have read `process.env` before this module ran, so this takes the snapshot again with `.env` included.
- The file has no exports of its own.

## Relationships
- `src/infrastructure/config/store.ts`: provides `refreshEnvironment`, which this file calls.
- `src/main.ts`, `src/app.ts`, `src/worker.ts`: application entry points and bootstrap code in the neighbor list, which use this module for its side effect.
- `scripts/db/cache-clear.ts`, `scripts/db/sync-indexes.ts`, `scripts/db/sync-media.ts`, `scripts/ops/check-config.ts`, `scripts/ops/reencrypt.ts`, `scripts/ops/run-job.ts`: scripts in the neighbor list that depend on it, so they can see `.env` values.

## Notes
- Import order matters. Import this module first in an entry point so `.env` is loaded before anything reads the config.
- Shell-set variables win over `.env` values.
- Further background is in `docs/operate/configuration.md#read-once-override-on-top`.
