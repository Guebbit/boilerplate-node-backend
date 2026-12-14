---
source: src/infrastructure/config/dotenv.ts
source_sha256: ff7cf74f2aac57f7a94decc761a628b0f70883c1182262458bafa9a11d0736f1
context_sha256: c00eb9c04fa93faea515e7995a99243296c2852b0ed6e666d58c3d1883582891
generated_at: 2026-12-14T07:46:41.535582+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/dotenv.ts

## Purpose
A side-effect-only module that loads `.env` from the working directory into `process.env` and then tells the config store to re-read the environment. Entry points import it first so the store never freezes a snapshot of `process.env` that lacks `.env` values.

## Key elements
- `import 'dotenv/config'`: loads `.env` into `process.env`. Keys already set (for example by the shell) are not overridden, which is dotenv's own rule.
- `refreshEnvironment()` (imported from `./store`): called once at module load. It makes the store take a fresh read of `process.env`, now including `.env`, in case the store had already read it.
- The file has no exports of its own.

## Relationships
- `src/infrastructure/config/store.ts`: supplies `refreshEnvironment`, which this file calls.
- Entry points and tooling that pair with it in the dependency graph: `src/main.ts`, `src/worker.ts`, `src/app.ts`, `scenarios/apply.ts`, `scenarios/run-live.ts`, `scenarios/support/development-doubles.ts`, `scripts/db/cache-clear.ts`, `scripts/db/sync-indexes.ts`, `scripts/db/sync-media.ts`, `scripts/ops/check-config.ts`, `scripts/ops/reencrypt.ts` and `scripts/ops/run-job.ts`. The file's header says an entry point imports it first, for its side effect alone.

## Notes
- Import order matters. Import this module before anything that reads configuration.
- The `refreshEnvironment()` call is a safeguard for when the store has already read `process.env` before this file ran.
- Shell-set variables take precedence over `.env` values.
- Further background is in `docs/operate/configuration.md#read-once-override-on-top`, which the file's header references.
