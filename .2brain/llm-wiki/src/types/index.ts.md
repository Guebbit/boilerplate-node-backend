---
source: src/types/index.ts
generated_at: 2026-12-14T12:46:56.493336+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/index.ts

## Purpose
The public type barrel for the codebase. It lets consumers import from one path (`@types`) regardless of whether a type comes from the generated API models, the generated AsyncAPI types, or the hand-written auth-context and helper type modules.

## Key elements
- `export * from '@api/models'`: re-exports the generated API models.
- `export * from './asyncapi.generated'`: re-exports the AsyncAPI types. `npm run gen:asyncapi` writes that file from `asyncapi.yaml`.
- Auth context types from `./auth-context`: `AuthContext`, `AuthorizationScope`, `Caller`, `CallerContext`, `Resolution`, `ResolveMissReason`, `ResolveOptions`, `SessionClock`, `PlatformCaller`, `TenantCaller`, `TenantCallerContext`. The source comment describes these as a transport-safe user representation.
- `AUTHORIZATION_SCOPES` is the only value export from `./auth-context`. It exists so a schema's `enum` can use the scopes.
- `SameMembers`, from `./same-members`: a compile-time check that two unions have the same members.
- `ServerImageFields` and `WithServerImage`, from `./server-image`: the server-decided image half of a write. The wire `imageUrl` is `null`-only.
- `RateLimitBudget`, from `./rate-limit-budget`: a module's rate-limit budget data. It is shared between `src/kernel/registry.ts`'s manifest field and infrastructure's limiter factory, and infrastructure may not import kernel.

## Relationships
The listed neighbors are consumers that depend on this barrel. They include scenarios (`scenarios/notes.ts`, `scenarios/support/...`), doc and contract scripts (`scripts/contracts/permission-security.ts`, `scripts/docs/generate-*.ts`), app wiring (`src/app/config-routes.ts`, `src/app/workers.ts`), and infrastructure adapters (email, image and mail workers, `image-signatures`, `image-store`, `job-drain`, `mail-transports`, `mailer`). The file itself only re-exports from `@api/models`, `./asyncapi.generated`, `./auth-context`, `./same-members`, `./server-image` and `./rate-limit-budget`.

## Notes
- `./asyncapi.generated` is generated, so don't edit it by hand. The paired frontend names its own generated file the same way, from its own copy of the shared half.
- `RateLimitBudget` lives here so infrastructure can use it without importing kernel.
- Apart from `AUTHORIZATION_SCOPES`, the hand-written exports are type-only.
