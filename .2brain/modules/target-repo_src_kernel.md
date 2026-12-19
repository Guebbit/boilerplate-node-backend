---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/kernel/
files: 15
updated: 2026-12-19T04:56:13.793349+00:00
---

# src/kernel/

## Purpose

`src/kernel/` is the shared, module-agnostic core that every feature module builds on. It holds the authorization vocabulary and per-request `Ability` (CASL), the "who is calling" port, the guards that enforce access on routes, the in-process event bus and durable outbox, boot-time config validation, and the module registry contract. The kernel must not import `src/modules/*`. Where it needs module behavior (sign-in, translations), it defines a port that a module registers at runtime.

## Key parts

- **Authorization model**
  - `permissions.ts` loads and validates the shared YAML vocabulary (`authorization-keys.generated.yaml`, `authorization-roles.generated.yaml`). It uses a rule → set → role scheme and reads the files once at import, so a malformed file fails at boot.
  - `ability.ts` builds the per-request CASL `Ability` from a resolved `Caller`.
  - `access/query.ts` compiles the same rules into a MongoDB filter and fails closed (`EMPTY_RESULT_QUERY`) when no rule matches.
  - `access/tenant.ts` holds the pinned site `_id` constant. It is a separate file to avoid import cycles.
- **Authentication port**
  - `authentication.ts` declares the `AuthResolver` and `CredentialResolver` registration slots and safe wrappers.
  - `cookies.ts` defines the session cookie name and helpers for reading the cookie and the `Authorization: Bearer` token.
- **Express middleware**
  - `middlewares/authorizations.ts` has the guards: they populate `request.authContext`, reject callers, enforce step-up freshness, and audit identity rejections. `assertDeclared` makes a mistyped rule fail at boot.
  - `middlewares/locale-preview.ts` lets staff who may read drafts preview a draft language.
  - `staff-read.ts` writes `admin.<resource>.viewed` audit entries for staff detail reads of other people's records.
- **Events**
  - `events.ts` is the in-process bus. It has no durability, retry or replay.
  - `outbox.ts` is the transactional outbox: events are written in the same Mongo transaction as the state change and published later by a relay.
- **Boot and wiring**
  - `registry.ts` defines the module manifest types that the app tier uses to wire modules in.
  - `module-config.ts` validates all config slices in one pass and reports every problem at once.
  - `config.ts` holds the step-up freshness windows and the outbox retry/retention policy.
- **Translation port**
  - `translation.ts` defines how read paths resolve content into a caller's language and how hard deletes remove translation rows. The translation module registers the implementation.

## How it connects

- **`src/modules/*`** (including `notes/` and `site/`) depend on the kernel for guards, `Ability`, events and the registry types. The kernel reaches modules only through registered ports (`AuthResolver`, `CredentialResolver`, translation) and manifest declarations. Modules communicate via `events.ts` when neither may import the other.
- **`src/app/`** sees every module. It consumes `registry.ts` and `module-config.ts` to turn the generated module list (`src/modules.ts`) into a running application.
- **`src/infrastructure/*`** (http, persistence, config, observability, adapters, runtime) is the adapter side. The kernel is store-agnostic except `access/query.ts` and `outbox.ts`, which are Mongo-specific. Reading arbitrary cookies is left to `@infrastructure/http/cookies`.
- **`shared/*.yaml`** is read by `permissions.ts` and `ability.ts`. The PHP twin reads the same artefacts, so authorization keys stay identical across both.

## Where to start

- `permissions.ts` and `ability.ts` explain the rule/set/role vocabulary and how a request's `Ability` is built, which the rest of the kernel relies on.
- `middlewares/authorizations.ts` shows how routes use that vocabulary in practice.
- `registry.ts` is the next read if you are adding a module.

## Connected modules
```mermaid
flowchart LR
    m_src_kernel["src/kernel/"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>40 files"]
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
- `src/kernel/middlewares/locale-preview.ts` — Express middleware that lets staff preview a draft (switched-off) language's translated text. If the caller's first `Accept-Language` choice is a draft language and the caller may read drafts, the request is re-bound to that language and the response is marked uncacheable. Everyone else keeps the live locale already chosen by `locale.ts`, and is never given an error.
- `src/kernel/module-config.ts` — The boot-time configuration gate: collects every config slice the application requires and validates them in a single pass, so a misconfigured deployment reports all of its problems at once rather than one per restart. Modules declare their own slices on the manifest; slices that belong to no module (and aren't the kernel's concern, since the kernel must not name an adapter) are passed in by the caller.
- `src/kernel/outbox.ts` — The transactional outbox. A domain event is written in the same Mongo transaction as the state change it announces, and a relay publishes it afterwards. The in-process bus (`./events`) has no durability. This is the durable path for events that must not be lost.
- `src/kernel/permissions.ts` — Loads and validates the declared authorization vocabulary from two shared YAML artefacts (`shared/authorization-keys.generated.yaml` and `shared/rules/authorization-roles.generated.yaml`), which the PHP twin reads identically. It models a CanCan/Solidus-style three-layer scheme: a rule is one action on one subject, a set is a named bundle of rules, and a role is a list of sets. Roles are data, but permissions are code: a deployment cannot invent rules. The files are read once at import, so a malformed file fails at boot rather than on a request.
- `src/kernel/registry.ts` — The module registry: the kernel-level type contract that turns the generated module list (`src/modules.ts`) into a running application. A module is a typed value whose manifest declares everything it needs the application to do on its behalf. This file defines the interfaces for those declarations. They let the app tier, which sees every module, wire up infrastructure and kernel code that is not allowed to import `src/modules/*`.
- `src/kernel/staff-read.ts` — Records an `admin.<resource>.viewed` audit entry when staff read someone else's record. A customer reading their own data is not an event, so only callers holding the resource's staff read rule (`display:<Subject>` or `read:<Subject>`) are recorded, and not when the record is their own. It covers detail reads only, because a list would write one entry per page.
- `src/kernel/translation.ts` — The kernel's translation port: it defines how read paths resolve user-authored content (a note's title, a page's description) into a caller's language. It also defines how an owner's hard delete or erasure removes that entity's translation rows. The translation module registers an implementation at runtime, in the same way a sign-in module registers `AuthResolver` in `src/kernel/authentication.ts`. Kernel code, such as a `createRepository` decorator, can therefore depend on translations without importing `src/modules/*` and creating a cycle.

---
[[target-repo_INDEX|← target-repo index]]
