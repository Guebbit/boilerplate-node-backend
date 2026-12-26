---
source: src/types/index.ts
source_sha256: a393cec6feba67519bf45358d4d6ba69af53027770496f1351b7b9d28d9cab70
context_sha256: fa99557213b47bf293ea6add4eb4169f01d6a51be47920645d1a3994f637a294
generated_at: 2026-12-25T00:40:58.805599+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/index.ts

## Purpose
The public type barrel, imported via the `@types` alias. It re-exports generated API models, generated AsyncAPI types, and the hand-written auth-context types and small shared utility types. Consumers get one import path whichever source a type comes from.

## Key elements
- `export * from '@api/models'`: the generated API models.
- `export * from './asyncapi.generated'`: types generated from `asyncapi.yaml` by `npm run gen:asyncapi`.
- Auth context types from `./auth-context`: `AuthContext`, `AuthorizationScope`, `Caller`, `CallerContext`, `CredentialKind`, `Resolution`, `ResolveMissReason`, `ResolveOptions`, `SessionClock`, `PlatformCaller`, `TenantCaller` and `TenantCallerContext`. The file describes these as a transport-safe user representation.
- `AUTHORIZATION_SCOPES`: the only value export besides the `export *` re-exports. It is the scope list as a runtime value that a schema's `enum` can use.
- `SameMembers`: a compile-time check that two unions have the same members.
- `ServerImageFields`, `WithServerImage`: the server-decided image half of a write. The wire `imageUrl` is `null`-only.
- `RateLimitBudget`: a module's rate-limit budget data. It is shared between `src/kernel/registry.ts`'s manifest field and infrastructure's limiter factory, which may not import kernel.

## Relationships
The listed neighbors (scenarios, scripts, `src/app`, and the `src/infrastructure/adapters` workers, mailer and image modules) depend on this barrel for these types. Their individual imports aren't visible in this file. Within the barrel, it re-exports from `@api/models` and from the sibling modules `./auth-context`, `./same-members`, `./server-image` and `./rate-limit-budget`.

## Notes
- `./asyncapi.generated` is generated output. Regenerate it with `npm run gen:asyncapi` and don't edit it by hand. The paired frontend names its own file the same way, from its own copy of the shared half.
- `export *` from two sources can create name collisions. Keep names unique across `@api/models` and the AsyncAPI types.
- `RateLimitBudget` is exported here so infrastructure can use it without importing kernel.
