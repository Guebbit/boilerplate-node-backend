---
source: src/modules/audit-logs/index.ts
source_sha256: c9ed82e65e326a3d36cc0fcd7abb78338a856bccc0ae24c46bc7cbf47d720cc0
context_sha256: b2660cce31529e04ef15f275910f990df12cdefa4ef52d5c3608f33eef63d54b
generated_at: 2026-12-19T06:20:54.798396+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/index.ts

## Purpose
Public barrel for the audit-logs module. Per its doc comment, it is the only surface sibling modules may import. It re-exports the module's service API and model types, so other code never reaches into the module's internal files.

## Key elements
- `export * from './service'`: re-exports all runtime exports of `service.ts`.
- `export type * from './model'`: re-exports the types from `model.ts`. This is type-only, so no runtime values come through it.

## Relationships
- `service.ts`: its exports are re-exported as the module's public API.
- `model.ts`: its types are re-exported type-only.
- `get-observability-audit.ts`, `api.contract.test.ts` and `tenant-refusals.test.ts` are graph neighbors. They sit outside the module, so they are presumably consumers of this barrel. The file itself shows no direct interaction with them.

## Notes
- The doc comment says `module.ts` registers the write path from its `onRegistered` hook. That registration is not done here, and `module.ts` is not re-exported.
- Models are exposed as types only. Any runtime value needed from the module has to come from `service`.
- The doc comment links to `docs/modules/audit-logs.md#its-neighbourhood` and `docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel`. These describe the barrel rule (the "published language").
