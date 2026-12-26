---
source: src/modules/audit-logs/index.ts
source_sha256: c9ed82e65e326a3d36cc0fcd7abb78338a856bccc0ae24c46bc7cbf47d720cc0
context_sha256: 5f92c6d0a41686e143709aaf5daa704d61feb1c716776787bedcc67860de5175
generated_at: 2026-12-25T00:19:46.631186+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/index.ts

## Purpose
Public barrel for the audit-logs module. Per its doc comment, it is the only surface sibling modules may import. It re-exports the module's service API and its model types, so consumers never reach into internal files.

## Key elements
- `export * from './service'`: re-exports everything the service module exports (runtime values).
- `export type * from './model'`: re-exports the model's types only. No runtime values come through this line.

## Relationships
- `./service`: all of its exports are passed through this barrel.
- `./model`: its types are re-exported type-only.
- The neighbors below sit in the dependency graph. Since this barrel is the intended import surface, they are most likely consumers of it, but the file content doesn't confirm that:
  - `src/modules/observability/controllers/get-observability-audit.ts`
  - `src/modules/observability/tests/contract/api.contract.test.ts`
  - `src/modules/personal-tokens/tests/integration/resolver.test.ts`
  - `tests/integration/tenant-refusals.test.ts`

## Notes
- The file contains no logic of its own, only re-exports.
- Because the model is exported with `export type *`, importers can't use anything from `./model` as a runtime value.
- The doc comment says `module.ts` registers the write path from its `onRegistered` hook.
- The doc comment links to `docs/modules/audit-logs.md#its-neighbourhood` and `docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel`. These explain the module's neighbourhood and the barrel rule (published language).
