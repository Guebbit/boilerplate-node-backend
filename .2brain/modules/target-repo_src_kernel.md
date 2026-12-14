---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/kernel/
files: 15
updated: 2026-12-14T09:40:40.948689+00:00
---

# src/kernel/

## Purpose

`src/kernel/` is the shared core that every feature module builds on. It defines the authorization model (roles, rules, CASL abilities), the ports through which modules reach sign-in and translation without importing each other, the in-process event bus and transactional outbox, and the module registry and boot-time config validation. Kernel code must not import `src/modules/*`. Anything it needs from a module is exposed as a registration slot or a manifest type.

## Key parts

- **Authorization vocabulary and ability**
  - `permissions.ts` loads and validates the shared YAML keys and roles at import, so a malformed file fails at boot. It models rule → set → role.
  - `ability.ts` builds the per-request CASL `Ability` from a resolved `Caller`.
  - `access/query.ts` compiles the same rules into a MongoDB filter via `@casl/mongoose`. It fails closed and returns `EMPTY_RESULT_QUERY` when no rule matches.
  - `access/tenant.ts` holds the pinned site `_id` constant in its own file to avoid import cycles.
- **Authentication port**
  - `authentication.ts` holds the registration slots for `AuthResolver` (sign-in) and the optional `CredentialResolver` (`sk_…` machine keys), plus safe wrapper functions.
  - `cookies.ts` defines the session cookie name and reads the session cookie and the `Authorization: Bearer` token.
- **Express middleware**
  - `middlewares/authorizations.ts` has the guards. They populate `request.authContext`, enforce action/subject rules, require recent re-authentication (`requireFreshAuth`), use `assertDeclared` to fail at boot on undeclared rules, and audit identity-guard rejections.
  - `middlewares/locale-preview.ts` lets staff preview a draft language through `Accept-Language`.
  - `staff-read.ts` records `admin.<resource>.viewed` audit entries for staff detail reads of other people's records.
- **Events**
  - `events.ts` is the in-process bus, with no durability, retry or replay.
  - `outbox.ts` is the durable path. It writes the event in the same Mongo transaction as the state change, and a relay publishes it afterwards.
- **Module wiring and config**
  - `registry.ts` defines the manifest and registry types that turn `src/modules.ts` into a running app.
  - `module-config.ts` validates all required config slices in one pass.
  - `config.ts` holds the step-up freshness windows and the outbox retry and retention policy.
- **Translation port**
  - `translation.ts` defines how read paths resolve user-authored content into a caller's language, and how hard delete or erasure removes translation rows. The translation module registers the implementation at runtime.

## How it connects

- **`src/modules/*` (e.g. notes, site):** modules depend on the kernel for guards, abilities, access queries, events and the registry types. The kernel reaches back into them only through registered ports (`AuthResolver`, `CredentialResolver`, translation) and the manifest declarations in `registry.ts`.
- **`src/app/`:** the app tier sees every module, so it consumes the registry types to wire up the infrastructure and kernel code that may not import modules.
- **`src/infrastructure/*`:** the kernel uses infrastructure pieces such as HTTP cookie helpers (`@infrastructure/http/cookies`). Mongo-specific code is confined to `access/query.ts` and `outbox.ts`, and the kernel does not name an adapter.
- **`shared/*.yaml` and the PHP twin:** the generated authorization keys and roles are read by `permissions.ts` and `ability.ts`, and the PHP twin reads the same files.

## Where to start

- `permissions.ts`: the rule/set/role vocabulary that the rest of the authorization code builds on.
- `middlewares/authorizations.ts`: how requests get authenticated and checked in practice. Read it alongside `authentication.ts` and `ability.ts`.

## Connected modules
```mermaid
flowchart LR
    m_src_kernel["src/kernel/"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>35 files"]
    m_scripts_contracts["scripts/contracts/<br/>45 files"]
    m_scripts_docs["scripts/docs/<br/>19 files"]
    m_src["src/<br/>21 files"]
    m_src_app["src/app/<br/>16 files"]
    m_src_infrastructure["src/infrastructure/<br/>22 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>19 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_modules_notes["src/modules/notes/<br/>52 files"]
    m_src_modules_site["src/modules/site/<br/>10 files"]
    m_src_kernel --- m_scenarios
    m_src_kernel --- m_scripts
    m_src_kernel --- m_scripts_contracts
    m_src_kernel --- m_scripts_docs
    m_src_kernel --- m_src
    m_src_kernel --- m_src_app
    m_src_kernel --- m_src_infrastructure
    m_src_kernel --- m_src_infrastructure_adapters
    m_src_kernel --- m_src_infrastructure_config
    m_src_kernel --- m_src_infrastructure_http
    m_src_kernel --- m_src_infrastructure_observability
    m_src_kernel --- m_src_infrastructure_persistence
    m_src_kernel --- m_src_infrastructure_runtime
    m_src_kernel --- m_src_modules_notes
    m_src_kernel --- m_src_modules_site
    style m_src_kernel stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scenarios|scenarios/]] · [[target-repo_scripts|scripts/]] · [[target-repo_scripts_contracts|scripts/contracts/]] · [[target-repo_scripts_docs|scripts/docs/]] · [[target-repo_src|src/]] · [[target-repo_src_app|src/app/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_config|src/infrastructure/config/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_infrastructure_observability|src/infrastructure/observability/]] · [[target-repo_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[target-repo_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[target-repo_src_modules_notes|src/modules/notes/]] · … and 1 more

## Files
- `src/kernel/ability.ts` — Builds the per-request CASL `Ability` from a resolved `Caller`: the rules their role holds, plus the conditions those rules carry. It is the single object authorization questions are asked of. Rules compile into DB queries and can be packed for the browser. The keys come from `shared/authorization-keys.generated.yaml`, which the PHP twin also reads.
- `src/kernel/access/query.ts` — Turns a caller's CASL rules into the MongoDB filter that answers them, so the access restriction is part of the read itself. It uses `@casl/mongoose` to compile the same rules the route guard reads, so modules don't hand-write filter fragments that can silently drift from the rules. It fails closed: a caller with no matching rule gets CASL's `EMPTY_RESULT_QUERY`, which matches nothing, and never a missing filter. It is the kernel's one store-specific (Mongo) file besides `src/kernel/outbox.ts`.
- `src/kernel/access/tenant.ts` — Defines the single constant that holds the one site's pinned `_id`. It lives in its own file so `permissions.ts` and any modules that also need the id can import it without creating an import cycle.
- `src/kernel/authentication.ts` — Declares the kernel's "who is making this request" port. A sign-in module supplies an `AuthResolver` at boot, and an optional credential module supplies a `CredentialResolver` for `sk_…` machine keys. The kernel only knows where credentials travel on a request, and this file holds the registration slots and the safe wrapper functions callers use.
- `src/kernel/config.ts` — Defines the kernel's configuration: the step-up (re-authentication) freshness windows used by `requireFreshAuth`, and the retry/retention policy for the transactional outbox relay. It lives at kernel level because any module with a money or identity route mounts `requireFreshAuth`, and modules may not reach into a sibling's config.
- `src/kernel/cookies.ts` — Defines the session cookie's name and the helpers for reading credentials off an incoming request: the session cookie and the `Authorization: Bearer` token. Per its module doc, the session cookie is a sign-in module's own credential, and also the SSE-only auth path in `src/kernel/middlewares/authorizations.ts`. Reading an arbitrary cookie is left to `@infrastructure/http/cookies`.
- `src/kernel/events.ts` — In-process domain event bus: the sanctioned way two modules communicate when neither can import the other (the import graph must stay acyclic). A mutual relationship becomes a one-way import plus an event. It is explicitly not a broker: no durability, no retry, no replay.
- `src/kernel/middlewares/authorizations.ts` — Express guards built on the resolver in `src/kernel/authentication.ts`. They populate `request.authContext`, reject unauthenticated or unauthorized callers, and gate sensitive actions on how recently the caller proved their identity. Guards take an action and a subject, never a role name. Rules are declared in code beside the routes that check them, and `assertDeclared` refuses a rule no module owns, so a typo in a mount fails at boot. Every rejection from the identity guards is audited before the response is sent.
- `src/kernel/middlewares/locale-preview.ts` — Express middleware that lets staff preview a draft (switched-off) language's translated text. If the caller's first `Accept-Language` choice is a draft language and the caller may read drafts, the request is re-bound to that language and the response is marked private and uncached. Everyone else keeps the live locale chosen earlier by `locale.ts`, with no error.
- `src/kernel/module-config.ts` — The boot-time configuration gate: collects every config slice the application requires and validates them in a single pass, so a misconfigured deployment reports all of its problems at once rather than one per restart. Modules declare their own slices on the manifest; slices that belong to no module (and aren't the kernel's concern, since the kernel must not name an adapter) are passed in by the caller.
- `src/kernel/outbox.ts` — The transactional outbox. A domain event is written in the same Mongo transaction as the state change it announces, and a relay publishes it afterwards. The in-process bus (`./events`) has no durability. This is the durable path for events that must not be lost.
- `src/kernel/permissions.ts` — Loads and validates the declared authorization vocabulary from two shared YAML artefacts (`shared/authorization-keys.generated.yaml` and `shared/rules/authorization-roles.generated.yaml`), which the PHP twin reads identically. It models a CanCan/Solidus-style three-layer scheme: a rule is one action on one subject, a set is a named bundle of rules, and a role is a list of sets. Roles are data, but permissions are code: a deployment cannot invent rules. The files are read once at import, so a malformed file fails at boot rather than on a request.
- `src/kernel/registry.ts` — The module registry: the kernel-level type contract that turns the generated module list (`src/modules.ts`) into a running application. A module is a typed value whose manifest declares everything it needs the application to do on its behalf. This file defines the interfaces for those declarations. They let the app tier, which sees every module, wire up infrastructure and kernel code that is not allowed to import `src/modules/*`.
- `src/kernel/staff-read.ts` — Records an `admin.<resource>.viewed` audit entry when staff read someone else's record. A customer reading their own data is not an event, so only callers holding the resource's staff read rule (`display:<Subject>` or `read:<Subject>`) are recorded, and not when the record is their own. It covers detail reads only, because a list would write one entry per page.
- `src/kernel/translation.ts` — The kernel's translation port: it defines how read paths resolve user-authored content (a note's title, a page's description) into a caller's language. It also defines how an owner's hard delete or erasure removes that entity's translation rows. The translation module registers an implementation at runtime, in the same way a sign-in module registers `AuthResolver` in `src/kernel/authentication.ts`. Kernel code, such as a `createRepository` decorator, can therefore depend on translations without importing `src/modules/*` and creating a cycle.

---
[[target-repo_INDEX|← target-repo index]]
