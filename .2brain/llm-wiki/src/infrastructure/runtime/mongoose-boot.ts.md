---
source: src/infrastructure/runtime/mongoose-boot.ts
source_sha256: 11b4f58dccabf6ddd68d571827b8a55d92349aa2be0ea5510f3e844f2f15774d
context_sha256: e22003f2f368287b0dee84662bfc4be6ec64644925bbb85e99d3d39270071f4a
generated_at: 2026-12-29T06:11:46.053190+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/mongoose-boot.ts

## Purpose
A side-effect-only module that applies the Mongoose defaults at startup. Entry points import it as their first project import, so the defaults are set before any model module is evaluated. A call placed after the imports would be too late, because ES imports are hoisted above it.

## Key elements
- No exports. The module's only behavior is the top-level call `applyMongooseDefaults()`, imported from `./mongoose-defaults`, which runs when the module is first evaluated.

## Relationships
- **`src/infrastructure/runtime/mongoose-defaults.ts`**: provides `applyMongooseDefaults`, which this file calls. The actual configuration lives there.
- **Entry points and tooling** that are graph neighbors, and so presumably import this for its side effect:
  - `src/main.ts`, `src/serve.ts`, `src/worker.ts`
  - `scripts/db/sync-indexes.ts`
  - `scripts/ops/reapply-erasures.ts`, `scripts/ops/reencrypt.ts`, `scripts/ops/run-job.ts`
  - `src/modules/access/scripts/bootstrap-access.ts`
  - `tests/support/setup.ts`, `tests/replicas/support/grant-role.ts`

## Notes
- **Import order matters.** It must be the first project import in each entry point, ahead of anything that pulls in a model module.
- A bundler or linter that reorders imports, or a side-effect-free import optimization, could silently break this.
- Calling `applyMongooseDefaults()` directly from an entry point's body does not work, because hoisted imports have already evaluated the models by then.
