---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/types/
files: 5
updated: 2026-12-29T05:34:37.080959+00:00
---

# src/types/

## Purpose

`src/types/` holds the codebase's shared, type-only definitions. Putting a type here lets modules that are not allowed to import from each other (for example, infrastructure and kernel) still share it. Types are erased at compile time, so this adds no runtime dependency. The module also provides `@types`, a single import path for types from different sources.

## Key parts

- **`index.ts`**: the public barrel, imported as `@types`. It re-exports generated API models, generated AsyncAPI types and several hand-written types, so consumers don't need to know where a type comes from.
- **`auth-context.ts`**: defines three types.
  - `AuthContext` describes who is making a request.
  - `Caller` is what an authorization rule may safely read about that person.
  - `CallerContext` is what a service reads about the request that carried them.

  Together they keep controllers, middleware and the `@kernel` resolver port independent of Mongoose `UserDocument` internals. The builders `callerContextOf` and `tenantCallerContextOf` are not here. They live in `http/request.ts` because they do HTTP work.
- **`rate-limit-budget.ts`**: `RateLimitBudget` is a plain-data description of one rate-limit budget. Modules declare these on their manifest (`AppModule.rateLimits` in `@kernel/registry`). `buildRateLimiter` in `@infrastructure/http/middlewares/rate-limit` turns each one into an Express middleware.
- **`server-image.ts`**: types for the image part of a write request as the server decides it, not as the client's body states it. Only the upload pipeline may set these fields. The file replaces a request type's client-supplied image fields with server-controlled ones.
- **`same-members.ts`**: a shared compile-time check that two union types name exactly the same members. It is used for pairs that must not drift apart, such as an app-tier list and the contract's enum of the same values. Adding a member to only one side then fails `tsc`.

## How it connects

The dependency graph links this module to the kernel, the infrastructure layer (`adapters`, `http`, `observability`), `app`, the feature modules (`notes`, including its controllers and services, `admin-key` and `site`), and the `scripts/contracts/` and `scripts/docs/` tooling. Beyond what the file descriptions state, this page doesn't detail those links. The relationships the descriptions support are:

- **Kernel and infrastructure:** `rate-limit-budget.ts` exists so infrastructure can build limiters from a shape that kernel manifests declare, without importing from kernel.
- **Kernel, controllers and middleware:** these use the `auth-context.ts` types in place of Mongoose user documents.
- **HTTP layer:** the `CallerContext` builders in `http/request.ts` produce the types defined here.
- **Generated contracts:** the barrel re-exports generated API and AsyncAPI types. The `same-members.ts` check ties app-tier lists to the contract's enums.

## Where to start

- **`index.ts`**: shows what is available through `@types` and where each type comes from.
- **`auth-context.ts`**: the request-identity types are used across the controller, middleware and service layers.

## Connected modules
```mermaid
flowchart LR
    m_src_types["src/types/"]
    m_scripts_contracts["scripts/contracts/<br/>47 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_src["src/<br/>10 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_admin_key["src/modules/admin-key/<br/>6 files"]
    m_src_modules_notes["src/modules/notes/<br/>29 files"]
    m_src_modules_notes_controllers["src/modules/notes/controllers/<br/>7 files"]
    m_src_modules_notes_services["src/modules/notes/services/<br/>7 files"]
    m_src_modules_site["src/modules/site/<br/>9 files"]
    m_src_types --- m_scripts_contracts
    m_src_types --- m_scripts_docs
    m_src_types --- m_src
    m_src_types --- m_src_app
    m_src_types --- m_src_infrastructure_adapters
    m_src_types --- m_src_infrastructure_http
    m_src_types --- m_src_infrastructure_observability
    m_src_types --- m_src_kernel
    m_src_types --- m_src_modules_admin_key
    m_src_types --- m_src_modules_notes
    m_src_types --- m_src_modules_notes_controllers
    m_src_types --- m_src_modules_notes_services
    m_src_types --- m_src_modules_site
    style m_src_types stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_admin-key|src/modules/admin-key/]] · [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]] · [[boilerplate-node-backend_src_modules_notes_controllers|src/modules/notes/controllers/]] · [[boilerplate-node-backend_src_modules_notes_services|src/modules/notes/services/]] · [[boilerplate-node-backend_src_modules_site|src/modules/site/]]

## Files
- `src/types/auth-context.ts` — Type-only module defining who is making a request (`AuthContext`), what an authorization rule may safely read about them (`Caller`), and what a service reads about the request that carried them (`CallerContext`). It decouples controllers, middleware and the `@kernel` resolver port from Mongoose `UserDocument` internals. The builders `callerContextOf` and `tenantCallerContextOf` are deliberately not here. They live in `http/request.ts` because they do HTTP work.
- `src/types/index.ts` — The public type barrel for the codebase. It re-exports generated API models, generated AsyncAPI types, and several hand-written types, so consumers import from one path (`@types`) whatever the origin of a type.
- `src/types/rate-limit-budget.ts` — Defines `RateLimitBudget`, the plain-data description of one rate-limit budget. Modules declare these on their manifest (`AppModule.rateLimits` in `@kernel/registry`), and `buildRateLimiter` (`@infrastructure/http/middlewares/rate-limit`) turns each one into an Express middleware. The file is in `src/types/` because infrastructure must build limiters from this shape but may not import from kernel. Types are erased at compile time, so this location avoids that restriction.
- `src/types/same-members.ts` — Provides a single, shared compile-time check that two union types name exactly the same members. It exists so that pairs that must not drift apart (for example, a list the app tier owns and the contract's enum of the same values) fail `tsc` when a member is added to only one side.
- `src/types/server-image.ts` — Defines the types for the image portion of a write request as the server decides it, not as a client's body states it. Only the upload pipeline may set the image-related fields, so this file replaces a request type's client-supplied image fields with server-controlled ones.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
