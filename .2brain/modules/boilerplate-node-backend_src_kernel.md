---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/kernel/
files: 15
updated: 2026-12-29T05:33:42.402125+00:00
---

# src/kernel/

## Purpose

`src/kernel/` is the shared core that every feature module builds on. It holds the cross-cutting contracts: who the caller is, what they may do, how modules register with the app, how they talk to each other without importing each other, and how boot-time config is validated. Its central rule is that it must not import `src/modules/*`. Where it needs a module's behavior, it defines a port (authentication, translation) or a registry type, and a module fills it in at runtime.

## Key parts

- **Authorization vocabulary and abilities**
  - `permissions.ts` loads rules, permission sets and preset roles from the shared generated YAML (`shared/authorization-keys.generated.yaml` and `shared/rules/authorization-roles.generated.yaml`), which the PHP twin also reads. It validates them once at import. `assertDeclared` rejects any rule no module owns.
  - `ability.ts` turns a resolved `Caller` into a per-request CASL `Ability`.
  - `access/query.ts` compiles the same rules into a MongoDB filter. It fails closed to `EMPTY_RESULT_QUERY`.
  - `access/tenant.ts` holds the single site's pinned `_id`. It is a separate file to avoid import cycles.
- **Authentication port**
  - `authentication.ts` is a registry of resolvers. A sign-in module supplies the session resolver, and credential modules supply `sk_`/`pat_` bearer-token resolvers. It also has prefix-dispatch helpers and wrappers that return a `malformed` miss when no resolver is installed.
  - `cookies.ts` has the session cookie name and helpers that read the session cookie and the `Authorization: Bearer` token.
- **HTTP guards (`middlewares/`)**
  - `authorizations.ts` has the Express guards. They populate `request.authContext`, reject unauthenticated callers, enforce permission rules and gate on how recently the caller authenticated. Refusals are logged, and the serious ones are also written as audit rows.
  - `locale-preview.ts` lets staff who may read drafts preview a draft language through `Accept-Language`.
- **Module wiring and config**
  - `registry.ts` defines the module manifest types and how a module registers capabilities with the app tier.
  - `module-config.ts` collects every required config slice and validates them in one pass.
  - `config.ts` has the step-up freshness windows and the outbox relay retry/retention policy.
- **Events**
  - `events.ts` is an in-process bus with no durability, retry or replay.
  - `outbox.ts` is the durable path. It writes an event row in the same transaction as the state change, and a relay publishes it afterwards.
- **Cross-cutting services**
  - `staff-read.ts` writes an `admin.<resource>.viewed` audit entry when staff read someone else's record. It covers detail reads only.
  - `translation.ts` is the translation port. It resolves content into the caller's language and removes translation rows on hard delete or erasure. The translation module registers the implementation.

## How it connects

- **`src/modules/*`** (including `admin-key`, `notes`, `site`): modules import kernel types and guards. They register capabilities through the manifest in `registry.ts`, and they supply implementations of the kernel ports (authentication resolvers, translation). Modules that must talk without importing each other use `events.ts`. The kernel's own files, such as `permissions.ts`, avoid importing modules.
- **`src/` and `src/app/`**: `src/modules.ts` is the generated module list that `registry.ts` turns into a running application. The app tier consumes the capabilities modules register.
- **`src/infrastructure/*`** (`http`, `persistence`, `security`, `observability`, `i18n`, `runtime`, `adapters`, `config`): the kernel uses HTTP helpers (for example `@infrastructure/http/cookies`) and persistence for the outbox and the query filters. Infrastructure and kernel code can use module capabilities through `registry.ts` without importing modules. `module-config.ts` does not name adapters, so the caller passes in config slices that belong to no module.
- **`shared/` YAML and the PHP twin**: the kernel reads the same authorization artefacts as the PHP side, so the two share one permission vocabulary.
- **`scripts/`, `src/types/`**: listed as connected in the dependency graph. The evidence here does not describe how.

## Where to start

- `permissions.ts`: the "roles are data, permissions are code" vocabulary that `ability.ts`, `access/query.ts` and the guards all build on.
- `registry.ts`: how a module declares what it needs and how the kernel stays independent of `src/modules/*`.

Read `middlewares/authorizations.ts` next to see how these pieces meet on a request.

## Connected modules
```mermaid
flowchart LR
    m_src_kernel["src/kernel/"]
    m_scripts["scripts/<br/>22 files"]
    m_scripts_contracts["scripts/contracts/<br/>47 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_src["src/<br/>10 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_i18n["src/infrastructure/i18n/<br/>8 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_infrastructure_security["src/infrastructure/security/<br/>7 files"]
    m_src_modules_admin_key["src/modules/admin-key/<br/>6 files"]
    m_src_modules_notes["src/modules/notes/<br/>29 files"]
    m_src_kernel --- m_scripts
    m_src_kernel --- m_scripts_contracts
    m_src_kernel --- m_scripts_docs
    m_src_kernel --- m_src
    m_src_kernel --- m_src_app
    m_src_kernel --- m_src_infrastructure_adapters
    m_src_kernel --- m_src_infrastructure_config
    m_src_kernel --- m_src_infrastructure_http
    m_src_kernel --- m_src_infrastructure_i18n
    m_src_kernel --- m_src_infrastructure_observability
    m_src_kernel --- m_src_infrastructure_persistence
    m_src_kernel --- m_src_infrastructure_runtime
    m_src_kernel --- m_src_infrastructure_security
    m_src_kernel --- m_src_modules_admin_key
    m_src_kernel --- m_src_modules_notes
    style m_src_kernel stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_i18n|src/infrastructure/i18n/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[boilerplate-node-backend_src_infrastructure_security|src/infrastructure/security/]] · [[boilerplate-node-backend_src_modules_admin-key|src/modules/admin-key/]] · … and 4 more

## Files
- `src/kernel/ability.ts` — Turns a resolved `Caller` into a per-request CASL `Ability`, the object every authorization question is asked of. Rules come from the caller's role and their conditions. CASL is used because its rules compile into database queries and can be packed for the browser. Rule keys come from `shared/authorization-keys.generated.yaml`, which the PHP twin also reads.
- `src/kernel/access/query.ts` — Compiles a caller's CASL rules into the MongoDB filter that restricts a read, using `@casl/mongoose`. The same rules that drive the route guard produce the query filter, so modules don't hand-write their own restriction fragments. Failure is closed: no matching rule yields CASL's `EMPTY_RESULT_QUERY`, a filter that matches nothing, never a missing filter.
- `src/kernel/access/tenant.ts` — Defines the single constant that holds the one site's pinned `_id`. It lives in its own file so `permissions.ts` and any modules that also need the id can import it without creating an import cycle.
- `src/kernel/authentication.ts` — Declares the kernel's "who is making this request" port. A sign-in module supplies the session resolver at boot, and credential modules supply resolvers for `sk_`/`pat_` bearer tokens. The file holds the registry, the credential-prefix dispatch helpers, and thin async wrappers that fall back to a `malformed` miss when no resolver is installed.
- `src/kernel/config.ts` — Defines the kernel's configuration: the step-up (re-authentication) freshness windows used by `requireFreshAuth`, and the retry/retention policy for the transactional outbox relay. It lives at kernel level because any module with a money or identity route mounts `requireFreshAuth`, and modules may not reach into a sibling's config.
- `src/kernel/cookies.ts` — Defines the session cookie's name and the helpers for reading credentials off an incoming request: the session cookie and the `Authorization: Bearer` token. Per its module doc, the session cookie is a sign-in module's own credential, and also the SSE-only auth path in `src/kernel/middlewares/authorizations.ts`. Reading an arbitrary cookie is left to `@infrastructure/http/cookies`.
- `src/kernel/events.ts` — An in-process domain event bus. It lets two modules communicate when neither can import the other, which keeps the import graph acyclic (`no-circular` in `.dependency-cruiser.cjs`). It is not a broker: it has no durability, retry, or replay.
- `src/kernel/middlewares/authorizations.ts` — Express guards built on the credential resolver in `@kernel/authentication`. They populate `request.authContext`, reject unauthenticated callers, enforce permission rules, and gate callers on how recently they authenticated. Every identity-guard refusal leaves a trail. A log line is always written, and a stored audit row is written when the refusal names an attack or refuses a known caller. Guards take an action and a subject, never a role name. Role contents come from shared YAML, and `assertDeclared` refuses a rule that no module owns, so a typo in a mount fails at boot.
- `src/kernel/middlewares/locale-preview.ts` — Express middleware that lets staff preview a draft (switched-off) language's translated text. If the caller's first `Accept-Language` choice is a draft language and they may read drafts, the request is re-bound to that language. Everyone else keeps the live locale already chosen by `locale.ts`, with no error.
- `src/kernel/module-config.ts` — The boot-time configuration gate: collects every config slice the application requires and validates them in a single pass, so a misconfigured deployment reports all of its problems at once rather than one per restart. Modules declare their own slices on the manifest; slices that belong to no module (and aren't the kernel's concern, since the kernel must not name an adapter) are passed in by the caller.
- `src/kernel/outbox.ts` — Implements the transactional outbox. A domain event is written as a Mongo row in the same transaction as the state change it announces, and a relay publishes it afterwards. The in-process bus (`./events`) has no durability, so this is the durable path for events that must not be lost.
- `src/kernel/permissions.ts` — Declares the authorization vocabulary of the kernel: permission rules, permission sets (named bundles of rules), and preset roles (lists of sets). It loads these from two shared YAML artefacts, `shared/authorization-keys.generated.yaml` and `shared/rules/authorization-roles.generated.yaml`, which the PHP twin reads identically. The files are read and validated once at import, so a malformed file fails at boot rather than on a request. The design principle is "roles are data, permissions are code": a deployment can't invent a rule, and `assertDeclared` is where that is enforced.
- `src/kernel/registry.ts` — The module registry: the typed contract that turns the generated module list in `src/modules.ts` into a running application. A module is a typed value (a manifest), and everything it needs the application to do for it is declared in that one object. The file defines the types a module uses to register capabilities with the app tier. This lets infrastructure and kernel code use those capabilities without importing `src/modules/*`.
- `src/kernel/staff-read.ts` — Records the audit entry `admin.<resource>.viewed` when staff read someone else's record. Customers reading their own data are not events, so only callers holding the resource's staff read rule (`readAll:<Subject>` or `read:<Subject>`) are recorded, and not when the record is their own. It covers detail reads only, because a list would write one entry per page.
- `src/kernel/translation.ts` — The kernel's translation port: it defines how read paths resolve user-authored content (a note's title, a page's description) into a caller's language. It also defines how an owner's hard delete or erasure removes that entity's translation rows. The translation module registers an implementation at runtime, in the same way a sign-in module registers `AuthResolver` in `src/kernel/authentication.ts`. Kernel code, such as a `createRepository` decorator, can therefore depend on translations without importing `src/modules/*` and creating a cycle.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
