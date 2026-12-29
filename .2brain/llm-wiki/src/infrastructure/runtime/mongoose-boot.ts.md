---
source: src/infrastructure/runtime/mongoose-boot.ts
source_sha256: 11b4f58dccabf6ddd68d571827b8a55d92349aa2be0ea5510f3e844f2f15774d
context_sha256: 4d0f4e74fdecc59407cc74ea67fc955d752d3e1fb36c2d51634ae6609b5a8c82
generated_at: 2026-12-29T05:22:49.172467+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/mongoose-boot.ts

## Purpose
A side-effect-only module that applies the Mongoose defaults at process start. Entry points import it as their first project import so the defaults are in place before any model module is evaluated. Calling the function after the imports would be too late, because ES imports are hoisted above the call.

## Key elements
- **Module body**: calls `applyMongooseDefaults()` once, when the module is first imported.
- **Imported `applyMongooseDefaults`** (from `./mongoose-defaults`): the function that sets the defaults. This file does not define it.
- The file has no exports.

## Relationships
- **`src/infrastructure/runtime/mongoose-defaults.ts`**: provides `applyMongooseDefaults`, the only dependency. This file only invokes it.
- **Entry points and tooling**: `src/main.ts`, `src/serve.ts`, `src/worker.ts`, `scripts/db/sync-indexes.ts`, `scripts/ops/reencrypt.ts`, `scripts/ops/run-job.ts` and `tests/support/setup.ts` are graph neighbors. They are the consumers that import this file for its side effect.

## Notes
- **Import order matters.** Import it before any module that defines or loads Mongoose models. If another project import comes first, models may be evaluated before the defaults are applied.
- **Do not replace the import with an inline call.** A call placed after the imports runs too late, since hoisting evaluates the imports first.
