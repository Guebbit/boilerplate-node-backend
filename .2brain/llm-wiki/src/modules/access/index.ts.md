---
source: src/modules/access/index.ts
source_sha256: 72439cfe6174e0be4c61fc4deebb0260198c9ad48d882a274a8e56890ce57cbd
context_sha256: d128fd22a37de1dd3496c08e2085cdfffe9dff95172a821e15217f92274b1956
generated_at: 2026-12-14T11:06:17.542422+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/index.ts

## Purpose
Public barrel for the Access module. Per its doc comment, it is the only surface a sibling module may import. It re-exports the module's services and pure domain rules, and exposes the model's document types as types only.

## Key elements
- `export * from './services'`: publishes the module's services.
- `export * from './domain'`: publishes the pure rules in `domain/`.
- `export type * from './model'`: publishes model types only, such as `TenantDocument` and `MembershipDocument`. The runtime schemas are not exported.

## Relationships
- Re-exports from `src/modules/access/services/index.ts`, `src/modules/access/domain/index.ts`, and `src/modules/access/model.ts`.
- Several other files appear as graph neighbors, which suggests they import Access through this barrel: `src/modules/account/roles.ts`, `src/modules/account/services/two-factor-enrollment.ts`, `src/modules/account/session/*` (`account-view.ts`, `auth-context.ts`, `listing.ts`), `src/modules/api-keys/services/resolver.ts`, `scenarios/access-model.ts`, and some account and api-keys tests. The file itself only defines re-exports, so what each neighbor uses is not visible here.

## Notes
- `repository.ts` is deliberately not published, and neither are the runtime schemas in `model.ts`. The comment says this is the same for every module.
- Design rationale is in `docs/understand/authorization.md#where-it-lives` and `docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel`.
