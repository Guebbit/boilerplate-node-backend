---
source: src/types/index.ts
source_sha256: 876e3c6c3d357027120a0bf6de9ea89acfc38b7e8cfc0171935f62ba1dfabeb2
context_sha256: fa99557213b47bf293ea6add4eb4169f01d6a51be47920645d1a3994f637a294
generated_at: 2026-12-19T06:27:19.963967+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/index.ts

## Purpose
The public type barrel for the codebase. It re-exports generated API models, generated AsyncAPI types, and several hand-written types, so consumers import everything from one path (`@types`) whatever the source.

## Key elements
- `export * from '@api/models'`: the generated API models.
- `export * from './asyncapi.generated'`: types generated from `asyncapi.yaml` by `npm run gen:asyncapi`. The file is named after the spec it comes from.
- Auth context types from `./auth-context`: `AuthContext`, `AuthorizationScope`, `Caller`, `CallerContext`, `Resolution`, `ResolveMissReason`, `ResolveOptions`, `SessionClock`, `PlatformCaller`, `TenantCaller`, `TenantCallerContext`. The comment describes these as a transport-safe user representation.
- `AUTHORIZATION_SCOPES`: a runtime value (not just a type), so a schema's `enum` can use the scopes.
- `SameMembers` (from `./same-members`): a compile-time check that two unions have the same members.
- `ServerImageFields`, `WithServerImage` (from `./server-image`): the server-decided image half of a write. The wire `imageUrl` is `null`-only.
- `RateLimitBudget` (from `./rate-limit-budget`): a module's rate-limit budget data. It is shared between the manifest field in `src/kernel/registry.ts` and infrastructure's own limiter factory, which may not import kernel.

## Relationships
The graph neighbors are consumers of this barrel. They span `scenarios/`, `scripts/` (contract checks and the docs generators for rate-limit budgets and the role matrix), `src/app/` (`config-routes.ts`, `workers.ts`) and the `src/infrastructure/adapters/` modules (email and image workers, image signatures and store, job drain, mail transports, mailer). Per the file's own comments, `RateLimitBudget` exists so that infrastructure code can get the budget shape without importing kernel.

## Notes
- Only `AUTHORIZATION_SCOPES` is a value export. The other hand-written re-exports use `export type`, so they are erased at compile time.
- `./asyncapi.generated` is produced by `npm run gen:asyncapi`, so don't edit it by hand. The paired frontend names its own generated file the same way, from its own copy of the shared half.
