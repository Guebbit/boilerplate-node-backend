---
source: src/infrastructure/runtime/mongoose-boot.ts
source_sha256: 11b4f58dccabf6ddd68d571827b8a55d92349aa2be0ea5510f3e844f2f15774d
context_sha256: 60d01412efe1f549ef8d8967aec6b5968f43423a95801d1c612e748308c51933
generated_at: 2026-12-14T10:55:14.667382+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/mongoose-boot.ts

## Purpose
A side-effect-only module that calls `applyMongooseDefaults()` as soon as it is imported. Entry points import it first so the Mongoose defaults are in place before any model module is evaluated. Calling the function after the imports would be too late, because ES imports are hoisted above it.

## Key elements
- No exports. The module's only effect is the top-level call `applyMongooseDefaults()`, imported from `./mongoose-defaults`.

## Relationships
- **`mongoose-defaults.ts`**: provides `applyMongooseDefaults`, which this file invokes. The configuration logic lives there, and this file only triggers it at import time.
- **Entry points and scripts**: the neighbors that import this file for its side effect include `src/main.ts`, `src/serve.ts`, `src/worker.ts`, `scenarios/apply.ts`, `scenarios/run-live.ts`, `scenarios/run-server.ts`, `scripts/db/sync-indexes.ts`, `scripts/ops/reapply-erasures.ts`, `scripts/ops/reencrypt.ts`, `scripts/ops/run-job.ts`, and `src/modules/access/scripts/bootstrap-access.ts`.
- **Tests**: `tests/support/setup.ts` and `tests/replicas/support/grant-role.ts` are also neighbors in the graph.

## Notes
- Import order matters. This must be the first project import of an entry point, so that it is evaluated before any module that defines Mongoose models.
- Each new entry point or script that loads models needs this import.
