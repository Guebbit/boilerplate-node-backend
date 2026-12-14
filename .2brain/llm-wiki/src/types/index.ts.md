---
source: src/types/index.ts
source_sha256: 876e3c6c3d357027120a0bf6de9ea89acfc38b7e8cfc0171935f62ba1dfabeb2
context_sha256: fa99557213b47bf293ea6add4eb4169f01d6a51be47920645d1a3994f637a294
generated_at: 2026-12-14T08:21:37.956980+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/index.ts

## Purpose
The public type barrel for the project. It re-exports generated API models, generated AsyncAPI types, and a set of hand-written shared types, so consumers import from one path (`@types`) no matter where a type is defined.

## Key elements
- `export * from '@api/models'`: re-exports the generated API models.
- `export * from './asyncapi.generated'`: re-exports the generated AsyncAPI types. `npm run gen:asyncapi` writes this file from the AsyncAPI spec it is named after.
- Auth context types from `./auth-context`: `AuthContext`, `AuthorizationScope`, `Caller`, `CallerContext`, `Resolution`, `ResolveMissReason`, `ResolveOptions`, `SessionClock`, `PlatformCaller`, `TenantCaller`, `TenantCallerContext`. All are type-only re-exports.
- `AUTHORIZATION_SCOPES`: a value (not just a type) re-exported from `./auth-context`, so a schema's `enum` can use the scopes.
- `SameMembers`: from `./same-members`. A compile-time check that two unions have the same members.
- `ServerImageFields`, `WithServerImage`: from `./server-image`. They describe the server-decided image half of a write. The wire `imageUrl` is `null`-only.
- `RateLimitBudget`: from `./rate-limit-budget`. A module's rate-limit budget data.

## Relationships
- `RateLimitBudget` is shared between a kernel registry manifest field and infrastructure's own limiter factory, because infrastructure may not import kernel. The barrel is the neutral place both can reach.
- The listed neighbors (`src/infrastructure/adapters/*` for email, image, job-drain and mailer, plus `src/app/*`, `scenarios/*` and `scripts/*`) appear in the dependency graph as consumers of this barrel. The file content does not show which types each one uses.

## Notes
- This file contains no runtime logic. The only runtime export it adds is `AUTHORIZATION_SCOPES`. The `export *` lines may also pass through values from the generated modules.
- The auth context and other hand-written types are exported with `export type`, so they are erased at compile time.
- The AsyncAPI file is named after its spec. The paired frontend names its own file the same way, from its own copy of the shared half.
