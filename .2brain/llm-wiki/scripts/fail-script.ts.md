---
source: scripts/fail-script.ts
source_sha256: 595849b90e2319360fe87522ed5404462230b236655e474cdd7fe75e4c5cde1b
context_sha256: 6a4ed6493cba78659a226528959b33798f8c5e0542d4a55e4022e2e51164a5ba
generated_at: 2026-12-14T10:08:50.089539+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/fail-script.ts

## Purpose
Provides `failScript`, a last-resort handler for a script's top-level promise rejection: it logs that the script failed and sets a non-zero exit code. It lives in its own import-free file so docs generators can use it without pulling in the logger, config, or Mongoose that `run-script.ts` loads.

## Key elements
- `failScript(error: unknown): void` — calls `console.error('Script failed.', error)` and sets `process.exitCode = 1`. It does not call `process.exit()`, so pending work can finish.

## Relationships
The neighboring scripts are in the dependency graph as consumers of this handler. They are the contract schema generator, the docs generators (audit actions, dependency map, jobs, module graph, rate-limit budgets, role matrix), the mutation runners (`run-diff.ts`, `run-shards.ts`) and the Prism smoke test runner. The file's own doc comment says to use it as `main().catch(failScript)` in scripts that don't go through `runScript`. It has no imports of its own.

## Notes
- Intended only for scripts that bypass `runScript`; `run-script.ts` is the heavier alternative that loads the logger, config and Mongoose.
- Output goes through `console.error`, not the project logger, which is deliberate for keeping it dependency-free.
