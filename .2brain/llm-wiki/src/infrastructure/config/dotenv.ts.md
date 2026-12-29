---
source: src/infrastructure/config/dotenv.ts
source_sha256: ff7cf74f2aac57f7a94decc761a628b0f70883c1182262458bafa9a11d0736f1
context_sha256: 7e404aed755da135a70a7f1985330c3908e9c6b389835bb59d01df509efe3fdd
generated_at: 2026-12-29T06:04:30.391213+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/dotenv.ts

## Purpose
A side-effect-only module that loads `.env` from the working directory into `process.env` and then tells the config store to re-read the environment. Entry points import it first so that the store never freezes a snapshot of `process.env` that lacks `.env` values.

## Key elements
- `import 'dotenv/config'`: loads `.env` into `process.env`. Variables already set in the shell are not overridden (dotenv's own rule).
- `refreshEnvironment()` (imported from `./store`): called once at module load, so the store re-reads `process.env`, `.env` values included, in case it had already read it.
- The file has no exports of its own. Importing it is the whole API.

## Relationships
- **`src/infrastructure/config/store.ts`**: provides `refreshEnvironment`. The store reads `process.env` once, which is why this module has to run before that read or else trigger a refresh.
- **Entry points and scripts** (`src/main.ts`, `src/worker.ts`, `src/app.ts`, the `scripts/db/*` and `scripts/ops/*` scripts, `src/modules/access/scripts/bootstrap-access.ts`, `src/modules/account/scripts/refresh-breached-passwords.ts`, `tests/replicas/support/grant-role.ts`): these are the neighbors in the dependency graph, and they pull the module in for its side effect.

## Notes
- Import order matters: import this module first in an entry point.
- Shell-set variables win over `.env` values.
- The module header points to `docs/operate/configuration.md#read-once-override-on-top` for the configuration design.
