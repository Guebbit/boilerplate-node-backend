---
source: src/types/index.ts
source_sha256: a393cec6feba67519bf45358d4d6ba69af53027770496f1351b7b9d28d9cab70
context_sha256: 5589077801eb32928e5a737e0ff97a3dd40c3ccbad13c054e71c44216949c09e
generated_at: 2026-12-29T06:41:13.646853+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/index.ts

## Purpose
The public type barrel. It lets consumers import from one path (`@types`) whether a type comes from the generated API models, the generated AsyncAPI types, or the hand-written auth-context and helper type modules.

## Key elements
- `export * from '@api/models'`: re-exports the generated API models.
- `export * from './asyncapi.generated'`: re-exports the AsyncAPI types. `npm run gen:asyncapi` writes this file from `asyncapi.yaml`.
- Auth context types, re-exported from `./auth-context`: `AuthContext`, `AuthorizationScope`, `Caller`, `CallerContext`, `CredentialKind`, `Resolution`, `ResolveMissReason`, `ResolveOptions`, `SessionClock`, `PlatformCaller`, `TenantCaller`, `TenantCallerContext`.
- `AUTHORIZATION_SCOPES`: the only runtime value re-exported by name. It is the scopes as a value that a schema's `enum` can use.
- `SameMembers`: a compile-time check that two unions have the same members. It comes from `./same-members`.
- `ServerImageFields` and `WithServerImage`: the server-decided image half of a write, from `./server-image`. The wire `imageUrl` is `null`-only.
- `RateLimitBudget`: a module's rate-limit budget data, from `./rate-limit-budget`.

## Relationships
The listed neighbors fall into three groups. The file's content doesn't show which names each one imports.
- **Scripts** (`scripts/contracts/permission-security.ts`, `scripts/docs/generate-rate-limit-budgets.ts`, `scripts/docs/generate-role-matrix.ts`) are in the graph as consumers of this barrel.
- **App wiring and HTTP** (`src/app/config-routes.ts`, `src/app/workers.ts`, `src/infrastructure/http/config.ts`, `src/infrastructure/http/middlewares/rate-limit.ts`) are also consumers.
- **Infrastructure adapters** (the email, image, job-drain, mail-transport, mailer and queue files under `src/infrastructure/adapters/`) are also consumers.
- `RateLimitBudget` is documented as shared between `kernel/registry.ts`'s manifest field and infrastructure's own limiter factory. Infrastructure may not import the kernel, so the type lives here.

## Notes
- The file contains only re-exports and no logic.
- The type-only exports use `export type`. `AUTHORIZATION_SCOPES` is a separate value export.
- The AsyncAPI file is named after its source spec. The paired frontend names its own copy the same way, from its own copy of the shared half.
