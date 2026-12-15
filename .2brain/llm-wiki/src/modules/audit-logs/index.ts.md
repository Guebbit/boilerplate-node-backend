---
source: src/modules/audit-logs/index.ts
source_sha256: c9ed82e65e326a3d36cc0fcd7abb78338a856bccc0ae24c46bc7cbf47d720cc0
context_sha256: 9178c8a3bed5150dfb07dfc8622286b3aa25cbccb47a8b4d118c252c412831da
generated_at: 2026-12-14T11:49:41.495491+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/index.ts

## Purpose
Public barrel for the audit-logs module. It is the only surface that sibling modules may import. It re-exports the module's service and model types, so consumers never reach into internal files. The header comment says `module.ts` registers the write path from its `onRegistered` hook.

## Key elements
- `export * from './service'` re-exports all runtime exports from `service.ts`.
- `export type * from './model'` re-exports only the types from `model.ts`, so no model runtime values leak through the barrel.

## Relationships
- `src/modules/audit-logs/service.ts`: re-exported in full (values and types).
- `src/modules/audit-logs/model.ts`: re-exported as types only.
- `src/modules/observability/controllers/get-observability-audit.ts` and `src/modules/observability/tests/contract/api.contract.test.ts`: both are listed as graph neighbors, which suggests they consume audit-logs through this barrel. The file itself does not show this.

## Notes
- The barrel contains no logic. Anything that should be public must be exported from `service.ts` or `model.ts`.
- The doc comment links to `docs/modules/audit-logs.md#its-neighbourhood` and `docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel`. These describe the barrel rule, which the comment calls the published language.
