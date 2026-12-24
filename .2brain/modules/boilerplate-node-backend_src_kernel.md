---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/kernel/
files: 15
updated: 2026-12-24T23:49:26.345626+00:00
---

# src/kernel/

## Purpose

`src/kernel/` is the application's shared core. It holds the contracts and cross-cutting machinery that feature modules plug into without importing each other or `src/modules/*`. That covers authorization (rules, abilities, query restriction, route guards), authentication ports, the module registry, boot-time config validation, in-process and durable event delivery, audit of staff reads, and the translation port. Its main aim is to keep the import graph acyclic. Modules register implementations at runtime, and the kernel depends only on interfaces.

## Key parts

- **Authorization model**
  - `permissions.ts` loads and validates rules, permission sets and preset roles from the shared YAML artefacts (`shared/authorization-keys.generated.yaml` and `shared/rules/authorization-roles.generated.yaml`, which the PHP twin also reads). It reads them once at import, so a malformed file fails at boot. Its stance is "roles are data, permissions are code", and `assertDeclared` enforces it.
  - `ability.ts` builds a per-request CASL `Ability` from the caller's role rules and their conditions.
  - `access/query.ts` compiles those same rules into a MongoDB filter for reads. It fails closed: no matching rule yields CASL's `EMPTY_RESULT_QUERY`.
  - `access/tenant.ts` holds the one site's pinned `_id` constant. It is a separate file to avoid import cycles with `permissions.ts`.
- **Authentication**
  - `authentication.ts` declares the ports that sign-in and optional credential modules (`sk_…` API keys, `pat_…` tokens) implement. It also holds the registry and dispatch helpers.
  - `cookies.ts` defines the session cookie name and the helpers that read the session cookie and the `Authorization: Bearer` token.
  - `middlewares/authorizations.ts` has the Express guards. They populate `request.authContext` and reject unauthenticated or unauthorized callers. They gate sensitive actions on recent re-authentication, and they audit or log every identity-guard rejection. Guards take an action and a subject, never a role name.
  - `config.ts` holds the step-up freshness windows used by `requireFreshAuth` and the outbox relay's retry and retention policy.
- **Events**
  - `events.ts` is an in-process domain event bus with no durability, retry or replay.
  - `outbox.ts` is the transactional outbox. An event is written in the same Mongo transaction as the state change it announces, and a relay publishes it afterwards.
- **Module wiring**
  - `registry.ts` defines the module manifest types that turn the generated module list in `src/modules.ts` into a running application.
  - `module-config.ts` collects and validates all required config slices in one pass, so every problem is reported at once.
- **Audit and i18n**
  - `staff-read.ts` records `admin.<resource>.viewed` when staff read someone else's record. It covers detail reads only.
  - `translation.ts` is the port for resolving user-authored content into the caller's language and for removing translation rows on hard delete or erasure.
  - `middlewares/locale-preview.ts` lets staff who may read drafts preview a draft language, based on their first `Accept-Language` choice.

## How it connects

- **`src/modules/*` (e.g. `notes`, `site`)**: Modules depend on the kernel, not the reverse. Feature modules declare a manifest against `registry.ts`. Sign-in and translation modules register implementations of the `authentication.ts` and `translation.ts` ports at boot. ESLint boundary rules forbid the kernel from importing `src/modules/*`.
- **`src/app/` and `src/`**: `src/modules.ts` holds the generated module list that `registry.ts` types. `module-config.ts` accepts config slices from its caller for things that belong to no module.
- **`src/infrastructure/*`**: Infrastructure uses module-provided behavior through the kernel's types. The kernel must not name an adapter, which is why `module-config.ts` takes adapter slices from outside. `cookies.ts` leaves reading arbitrary cookies to `@infrastructure/http/cookies`. The outbox depends on Mongo transactions (the persistence layer).
- **`shared/` YAML and `scripts/`**: The permission YAML files are generated shared artefacts that the PHP twin also reads. The dependency graph links `scripts/`, `scripts/contracts/` and `scripts/docs/` to this module, but the files provided don't show the details.

## Where to start

- `src/kernel/registry.ts` shows how modules plug into the kernel and why the kernel never imports them.
- `src/kernel/permissions.ts`, followed by `ability.ts` and `middlewares/authorizations.ts`, show how rules are declared, turned into abilities, and enforced on routes.

## Connected modules
```mermaid
flowchart LR
    m_src_kernel["src/kernel/"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>50 files"]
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
    m_src_modules_notes["src/modules/notes/<br/>53 files"]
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

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scenarios|scenarios/]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]] · … and 1 more

## Files
- `src/kernel/ability.ts` — Turns a resolved `Caller` into a CASL `Ability`, which is the object every authorization question is asked of. The ability is built per request from the declared rules the caller's role holds, plus the conditions those rules carry. CASL is used because its rules compile into database queries and can be packed for the browser. The rule keys come from `shared/authorization-keys.generated.yaml`, which the PHP twin also reads.
- `src/kernel/access/query.ts` — Compiles a caller's CASL rules into the MongoDB filter that restricts a read, using `@casl/mongoose`. The same rules that drive the route guard produce the query filter, so modules don't hand-write their own restriction fragments. Failure is closed: no matching rule yields CASL's `EMPTY_RESULT_QUERY`, a filter that matches nothing, never a missing filter.
- `src/kernel/access/tenant.ts` — Defines the single constant that holds the one site's pinned `_id`. It lives in its own file so `permissions.ts` and any modules that also need the id can import it without creating an import cycle.
- `src/kernel/authentication.ts` — Declares the kernel's authentication ports: the interfaces a sign-in module (session credentials) and optional credential modules (`sk_…` API keys, `pat_…` personal tokens) implement, plus the registry and dispatch helpers the kernel uses to call them. The kernel only knows where a credential travels on the request. Modules supply what it means at boot.
- `src/kernel/config.ts` — Defines the kernel's configuration: the step-up (re-authentication) freshness windows used by `requireFreshAuth`, and the retry/retention policy for the transactional outbox relay. It lives at kernel level because any module with a money or identity route mounts `requireFreshAuth`, and modules may not reach into a sibling's config.
- `src/kernel/cookies.ts` — Defines the session cookie's name and the helpers for reading credentials off an incoming request: the session cookie and the `Authorization: Bearer` token. Per its module doc, the session cookie is a sign-in module's own credential, and also the SSE-only auth path in `src/kernel/middlewares/authorizations.ts`. Reading an arbitrary cookie is left to `@infrastructure/http/cookies`.
- `src/kernel/events.ts` — An in-process domain event bus. It lets two modules communicate when neither can import the other, which keeps the import graph acyclic (`no-circular` in `.dependency-cruiser.cjs`). It is not a broker: it has no durability, retry, or replay.
- `src/kernel/middlewares/authorizations.ts` — Express guards built on the credential resolver in `@kernel/authentication`. They populate `request.authContext`, reject unauthenticated or unauthorized callers, and gate sensitive actions on how recently the caller re-authenticated. Every rejection from the identity guards is audited or logged before the response is sent, so a denied request leaves a trail. Guards take an action and a subject, never a role name. Rules are code declared beside the routes, and `assertDeclared` turns an undeclared rule into a boot failure.
- `src/kernel/middlewares/locale-preview.ts` — Express middleware that lets staff preview a draft (switched-off) language's translated text. If the caller's first `Accept-Language` choice is a draft language and they may read drafts, the request is re-bound to that language. Everyone else keeps the live locale already chosen by `locale.ts`, with no error.
- `src/kernel/module-config.ts` — The boot-time configuration gate: collects every config slice the application requires and validates them in a single pass, so a misconfigured deployment reports all of its problems at once rather than one per restart. Modules declare their own slices on the manifest; slices that belong to no module (and aren't the kernel's concern, since the kernel must not name an adapter) are passed in by the caller.
- `src/kernel/outbox.ts` — The transactional outbox. A domain event is written in the same Mongo transaction as the state change it announces, and a relay publishes it afterwards. The in-process bus (`./events`) has no durability. This is the durable path for events that must not be lost.
- `src/kernel/permissions.ts` — Loads and validates the declared permission rules, permission sets and preset roles from two shared YAML artefacts: `shared/authorization-keys.generated.yaml` and `shared/rules/authorization-roles.generated.yaml`. The PHP twin reads the same files. It follows the CanCan/Solidus model: a rule is one action on one subject, a set is a named bundle of rules, and a role is a list of sets. The files are read once at import, so a malformed file fails at boot instead of on the first request. The file's stance is "roles are data, permissions are code": a deployment can't invent a rule, and `assertDeclared` enforces that.
- `src/kernel/registry.ts` — The module registry: the kernel-level type contract that turns the generated module list in `src/modules.ts` into a running application. A module is a typed value (a manifest object) declaring everything it needs the application to do for it. This file defines the manifest's supporting types. Those types let infrastructure and kernel code use module-provided behavior without importing `src/modules/*`, which the ESLint boundary rules forbid.
- `src/kernel/staff-read.ts` — Records the audit entry `admin.<resource>.viewed` when staff read someone else's record. Reads by customers of their own data are not events, so only callers holding the resource's staff read rule (`readAll:<Subject>` or `read:<Subject>`) are recorded, and not when the record is their own. It covers detail reads only, because a list would write one audit entry per page.
- `src/kernel/translation.ts` — The kernel's translation port: it defines how read paths resolve user-authored content (a note's title, a page's description) into a caller's language. It also defines how an owner's hard delete or erasure removes that entity's translation rows. The translation module registers an implementation at runtime, in the same way a sign-in module registers `AuthResolver` in `src/kernel/authentication.ts`. Kernel code, such as a `createRepository` decorator, can therefore depend on translations without importing `src/modules/*` and creating a cycle.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
