---
source: scripts/fail-script.ts
source_sha256: 595849b90e2319360fe87522ed5404462230b236655e474cdd7fe75e4c5cde1b
context_sha256: 6a4ed6493cba78659a226528959b33798f8c5e0542d4a55e4022e2e51164a5ba
generated_at: 2026-12-14T07:19:20.591066+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/fail-script.ts

## Purpose
Provides `failScript`, a last-resort handler for a script's top-level promise rejection: it logs that the script failed and sets a non-zero exit code. It lives in its own import-free file so that docs generators can use it without pulling in the logger, config, or Mongoose that `run-script.ts` loads.

## Key elements
- `failScript(error: unknown): void`: calls `console.error('Script failed.', error)` and sets `process.exitCode = 1`. It does not call `process.exit`, so pending work can still finish.

## Relationships
The neighbors are scripts that use this handler, typically as `main().catch(failScript)`, instead of going through `runScript`:
- Docs generators: `scripts/docs/generate-audit-actions.ts`, `generate-dependency-map.ts`, `generate-jobs.ts`, `generate-module-graph.ts`, `generate-rate-limit-budgets.ts`, `generate-role-matrix.ts`
- Contracts generator: `scripts/contracts/generate-shared-rule-schemas.ts`
- Mutation runners: `scripts/mutation/run-diff.ts`, `scripts/mutation/run-shards.ts`
- Testing script: `scripts/testing/run-prism-smoke-test.ts`

## Notes
- Keep this file free of imports. That is the reason it exists separately from `run-script.ts`.
- Use it only for scripts that do not go through `runScript`.
