---
source: src/types/index.ts
source_sha256: a393cec6feba67519bf45358d4d6ba69af53027770496f1351b7b9d28d9cab70
context_sha256: fa99557213b47bf293ea6add4eb4169f01d6a51be47920645d1a3994f637a294
generated_at: 2026-12-24T04:30:05.697637+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/index.ts

## Purpose
The public type barrel for the codebase. It re-exports generated API models, generated AsyncAPI types, and several hand-written type modules. Consumers can import from one path (`@types`) without knowing which source a type comes from.

## Key elements
- `export * from '@api/models'`: re-exports the generated API models.
- `export * from './asyncapi.generated'`: re-exports the AsyncAPI types. `npm run gen:asyncapi` generates this file from `asyncapi.yaml`.
- Auth context types from `./auth-context`: `AuthContext`, `AuthorizationScope`, `Caller`, `CallerContext`, `CredentialKind`, `Resolution`, `ResolveMissReason`, `ResolveOptions`, `SessionClock`, `PlatformCaller`, `TenantCaller`, `TenantCallerContext`.
- `AUTHORIZATION_SCOPES`: the only runtime value exported from `./auth-context`. It lets a schema's `enum` use the scopes.
- `SameMembers`: a compile-time check that two unions have the same members.
- `ServerImageFields`, `WithServerImage`: the server-decided image half of a write. The wire `imageUrl` is `null`-only.
- `RateLimitBudget`: a module's rate-limit budget data.

## Relationships
- The neighbor files listed in the dependency graph consume this barrel. They include the infrastructure adapters (email, image and mail workers, the image store, signatures, job drain, mail transports and mailer), `src/app/*`, the scenarios, and the doc and contract scripts. I can't tell from this file which specific types each one uses.
- The file's comment says `RateLimitBudget` is shared between a kernel registry manifest field and infrastructure's own limiter factory. It says infrastructure may not import kernel, so the type lives here.

## Notes
- The barrel contains no logic. All of it is re-exports, and most are `export type`, so they are erased at compile time. The exceptions are the two `export *` lines and `AUTHORIZATION_SCOPES`.
- `./asyncapi.generated` is generated. Regenerate it with `npm run gen:asyncapi` and don't edit it by hand.
- The paired frontend names its AsyncAPI file the same way, from its own copy of the shared half.
