---
source: src/infrastructure/runtime/mongoose-boot.ts
source_sha256: 11b4f58dccabf6ddd68d571827b8a55d92349aa2be0ea5510f3e844f2f15774d
context_sha256: 36ec1f743f8133b02500259ef3a516fa374cab39b7ec4cc3666592e68ef96d5d
generated_at: 2026-12-14T08:03:39.426884+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/mongoose-boot.ts

## Purpose
A side-effect-only module that applies the project's Mongoose defaults when imported. Entry points import it first so the defaults are in place before any model module is evaluated. A plain function call placed after the imports would run too late, because ES imports are hoisted above it.

## Key elements
- No exports. On import, the module calls `applyMongooseDefaults()` from `./mongoose-defaults`.

## Relationships
- **`src/infrastructure/runtime/mongoose-defaults.ts`**: supplies `applyMongooseDefaults`, which this file invokes. The configuration logic itself lives there.
- Several neighbors are entry points or runners that plausibly import this file for its side effect: `src/main.ts`, `src/serve.ts`, `src/worker.ts`, `scenarios/apply.ts`, `scenarios/run-live.ts`, `scenarios/run-server.ts`, `scripts/db/sync-indexes.ts`, `scripts/ops/reencrypt.ts`, `scripts/ops/run-job.ts` and `tests/support/setup.ts`. The file itself only states that it should be imported first by an entry point.

## Notes
- It must be the first project import in an entry point. If a model module is evaluated before it, the defaults are not applied to that module.
- Importing it more than once does not re-run it, since ES modules are evaluated once per module instance.
