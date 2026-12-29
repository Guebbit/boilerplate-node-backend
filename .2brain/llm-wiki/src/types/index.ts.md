---
source: src/types/index.ts
source_sha256: a393cec6feba67519bf45358d4d6ba69af53027770496f1351b7b9d28d9cab70
context_sha256: 5589077801eb32928e5a737e0ff97a3dd40c3ccbad13c054e71c44216949c09e
generated_at: 2026-12-29T05:27:36.544460+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/index.ts

## Purpose
The public type barrel for the codebase. It re-exports generated API models, generated AsyncAPI types, and several hand-written types, so consumers import from one path (`@types`) whatever the origin of a type.

## Key elements
- `export * from '@api/models'`: re-exports the generated API models.
- `export * from './asyncapi.generated'`: re-exports the generated AsyncAPI types. `npm run gen:asyncapi` writes this file from `asyncapi.yaml`.
- Auth context types from `./auth-context`: `AuthContext`, `AuthorizationScope`, `Caller`, `CallerContext`, `CredentialKind`, `Resolution`, `ResolveMissReason`, `ResolveOptions`, `SessionClock`, `PlatformCaller`, `TenantCaller`, `TenantCallerContext`. The file's comments describe these as a transport-safe user representation.
- `AUTHORIZATION_SCOPES`: the only runtime value re-exported from `./auth-context`. It lets a schema's `enum` use the scopes.
- `SameMembers`: a compile-time check that two unions have the same members, from `./same-members`.
- `ServerImageFields`, `WithServerImage`: the server-decided image half of a write, from `./server-image`. The wire `imageUrl` is `null`-only.
- `RateLimitBudget`: a module's rate-limit budget data, from `./rate-limit-budget`. It is shared between `kernel/registry.ts`'s manifest field and infrastructure's limiter factory. Infrastructure may not import kernel.

## Relationships
The file lists the neighbors below as related in the dependency graph. The file itself shows no code that calls them. Their imports from this barrel are inferred from the graph, not visible here.
- `src/infrastructure/http/middlewares/rate-limit.ts` and `src/infrastructure/http/config.ts` likely consume `RateLimitBudget`. The barrel's comment names infrastructure's limiter factory as a consumer.
- `scripts/docs/generate-rate-limit-budgets.ts` and `scripts/docs/generate-role-matrix.ts` are docs generators in the graph.
- `scripts/contracts/permission-security.ts` is a contract script in the graph.
- The email, image, queue and job adapters under `src/infrastructure/adapters/`, along with `src/app/workers.ts` and `src/app/config-routes.ts`, depend on the barrel. This is presumably for the shared API, AsyncAPI and auth types.

## Notes
- It is a pure barrel with no logic of its own. Every export is `export *`, `export type`, or a single value re-export.
- `AUTHORIZATION_SCOPES` is deliberately a value export rather than a type, so schemas can use it.
- `./asyncapi.generated` is named after its source spec. The paired frontend names its own copy the same way, from its own copy of the shared half.
- `RateLimitBudget` is defined outside kernel so infrastructure can use it without importing kernel.
