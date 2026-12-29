---
source: src/modules/access/index.ts
source_sha256: 72439cfe6174e0be4c61fc4deebb0260198c9ad48d882a274a8e56890ce57cbd
context_sha256: a00e12c5de1bc13392a93aa904c843debef15abafd5f48b790df055055100d6f
generated_at: 2026-12-29T06:15:02.262915+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/index.ts

## Purpose
Public barrel for the `access` module. It is the only surface sibling modules may import from. It re-exports the module's services and pure domain rules, and exposes the model types without their runtime schemas.

## Key elements
- `export * from './services'`: publishes the module's service layer.
- `export * from './domain'`: publishes the pure rules in `domain/`.
- `export type * from './model'`: exports the model as types only, including `TenantDocument` and `MembershipDocument`. The runtime schemas are not exported.

## Relationships
- **Re-exports from:** `domain/index.ts`, `services/index.ts` and `model.ts`.
- **Consumers:** the neighbors outside `access` import through this barrel. They include `account/roles.ts`, the `account/services/` files (`email-change-undo.ts`, `two-factor-enrollment.ts`), the `account/session/` files (`account-view.ts`, `auth-context.ts`, `listing.ts`), `api-keys/services/notices.ts`, and the account unit and integration tests.

## Notes
- `repository.ts` and the runtime schemas in `model.ts` are deliberately left out. Other modules cannot reach them through this barrel.
- The header links to `docs/understand/authorization.md#where-it-lives` and `docs/understand/strategic-ddd.md`. Those docs cover the import rule and the "published language" barrel pattern.
