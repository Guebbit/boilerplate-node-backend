---
source: src/modules/access/index.ts
source_sha256: 72439cfe6174e0be4c61fc4deebb0260198c9ad48d882a274a8e56890ce57cbd
context_sha256: d4bfb38abf57fabc52b1d8dc74f8c1732f638ac9b1f1030d26d38568287c57e3
generated_at: 2026-12-24T23:50:38.116394+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/index.ts

## Purpose
Public barrel for the Access module. It is the only surface a sibling module may import. It re-exports the module's services and pure domain rules, and exposes the model types without the runtime schemas.

## Key elements
- `export * from './services'`: publishes the module's services.
- `export * from './domain'`: publishes the pure rules in `domain/`.
- `export type * from './model'`: publishes model types only. The header names `TenantDocument` and `MembershipDocument` as type-only exports.

## Relationships
- `src/modules/access/services/index.ts`, `src/modules/access/domain/index.ts` and `src/modules/access/model.ts` are the three sources this barrel re-exports.
- Other modules reach Access through this file. The neighbor list includes files in `account` (`src/modules/account/roles.ts`, `src/modules/account/services/two-factor-enrollment.ts`, and the `session/` files `account-view.ts`, `auth-context.ts` and `listing.ts`) and in `api-keys` (`src/modules/api-keys/services/notices.ts` and `src/modules/api-keys/services/owner-changes.ts`). It also includes some `account` tests and `scenarios/access-model.ts`. The graph links these files to this one, but the file's content doesn't show which symbols each uses.

## Notes
- `repository.ts` and the runtime schemas in `model.ts` are deliberately not exported. The header says this is the same for every module.
- Because `model` is exported with `export type *`, importers can't use its runtime values through this barrel.
- The header links to `docs/understand/authorization.md#where-it-lives` and `docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel`, which cover the rule and the barrel convention.
