---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/kernel/
files: 15
updated: 2026-12-29T06:49:39.996111+00:00
---

# src/kernel/

## Purpose

`src/kernel/` is the shared core that every module builds on. It declares who is making a request (authentication), what they may do (authorization), and the boot-time rules that wire modules into one application. It also provides the cross-module communication channels (an in-process event bus, a transactional outbox, and a translation port). The kernel never imports `src/modules/*` or a concrete adapter. Modules register behavior with it through manifests and ports, which keeps the import graph acyclic.

## Key parts

- **Authorization vocabulary and checks**
  - `permissions.ts` declares rules (`<action>:<subject>`), sets and preset roles. It reads `shared/authorization-keys.generated.yaml` and `shared/rules/authorization-roles.generated.yaml`, which the PHP twin also reads. Roles are data, but permissions are code.
  - `ability.ts` builds a per-request CASL `Ability` from a resolved `Caller` and answers rule-level questions (route guards, per-row checks, credential creation).
  - `access/query.ts` compiles the caller's CASL rules into a MongoDB filter via `@casl/mongoose`, so the restriction runs inside the query. It fails closed with `EMPTY_RESULT_QUERY`.
  - `access/tenant.ts` holds the single site's pinned `_id`. It is a separate file to avoid import cycles.
- **Authentication port**
  - `authentication.ts` holds the `AuthResolver` and per-kind credential resolver registries, the credential prefixes, and tolerant resolve wrappers.
  - `cookies.ts` defines the session cookie name and parses the cookie and the `Authorization: Bearer` header.
- **HTTP middlewares**
  - `middlewares/authorizations.ts` provides the Express guards. They populate `request.authContext`, reject unauthenticated callers, check rules, and enforce `requireFreshAuth`. They log refusals and store the significant ones as audit rows. `assertDeclared` fails boot on a rule no module owns.
  - `middlewares/locale-preview.ts` lets staff with draft-read permission preview a draft language.
  - `staff-read.ts` writes `admin.<resource>.viewed` audit entries when staff read someone else's record. It covers detail reads only.
- **Module wiring and config**
  - `registry.ts` defines the module manifest types and turns the generated module list in `src/modules.ts` into a running app.
  - `module-config.ts` is the boot-time gate. It validates all required config in one pass, using each module's own config slices plus caller-supplied `appSlices`.
  - `config.ts` holds the step-up freshness windows and the outbox relay retry and retention policy.
- **Cross-module communication**
  - `events.ts` is the in-process domain event bus. It has no durability, retry or replay.
  - `outbox.ts` is the durable path. It writes the event as a Mongo row in the same transaction as the state change, and a relay publishes it later.
  - `translation.ts` is the port that the translation module implements. It resolves user-authored content into the caller's language and removes translation rows on hard delete or erasure.

## How it connects

- **Modules (`src/modules/*`)**: Modules depend on the kernel, not the reverse. Sign-in modules (such as `account`) install the `AuthResolver`, credential modules (such as `api-keys` and `personal-tokens`) install per-kind resolvers, and the translation module registers the translation port. Modules declare their rules beside their routes and mount the kernel guards. They declare config slices on their manifest.
- **`src/app/`**: `registry.ts` and `module-config.ts` are what turn the module list into a running application.
- **`src/infrastructure/`**: The kernel does not name adapters. The caller passes in config that belongs to no module as `appSlices`. Helpers such as `@infrastructure/http/cookies` read cookies generally, while the kernel's `cookies.ts` covers only the session cookie. Besides `outbox.ts`, `access/query.ts` is the kernel's only Mongo-specific file.
- **Audit logging**: The middleware and `staff-read.ts` record audit entries. `audit-logs` is in this module's dependency list.
- **Shared YAML and the PHP twin**: The authorization key and role files are shared with a PHP implementation. The dependency list also shows `scripts/` and `scripts/contracts/`, but the evidence here does not show how they relate to the kernel.

## Where to start

- `src/kernel/permissions.ts`: it defines the rules, sets and roles vocabulary that the rest of the authorization code uses.
- `src/kernel/registry.ts`: it shows how modules declare themselves and how the kernel turns them into a running application. Then read `middlewares/authorizations.ts` to see how requests are guarded.

## Connected modules
```mermaid
flowchart LR
    m_src_kernel["src/kernel/"]
    m_scripts["scripts/<br/>77 files"]
    m_scripts_contracts["scripts/contracts/<br/>49 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_modules["src/modules/<br/>15 files"]
    m_src_modules_access["src/modules/access/<br/>18 files"]
    m_src_modules_account["src/modules/account/<br/>70 files"]
    m_src_modules_account_controllers["src/modules/account/controllers/<br/>44 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>38 files"]
    m_src_kernel --- m_scripts
    m_src_kernel --- m_scripts_contracts
    m_src_kernel --- m_scripts_docs
    m_src_kernel --- m_src_app
    m_src_kernel --- m_src_infrastructure
    m_src_kernel --- m_src_infrastructure_adapters
    m_src_kernel --- m_src_infrastructure_config
    m_src_kernel --- m_src_infrastructure_http
    m_src_kernel --- m_src_infrastructure_observability
    m_src_kernel --- m_src_infrastructure_persistence
    m_src_kernel --- m_src_modules
    m_src_kernel --- m_src_modules_access
    m_src_kernel --- m_src_modules_account
    m_src_kernel --- m_src_modules_account_controllers
    m_src_kernel --- m_src_modules_account_services
    style m_src_kernel stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_modules|src/modules/]] · [[boilerplate-node-backend_src_modules_access|src/modules/access/]] · [[boilerplate-node-backend_src_modules_account|src/modules/account/]] · [[boilerplate-node-backend_src_modules_account_controllers|src/modules/account/controllers/]] · … and 11 more

## Files
- `src/kernel/ability.ts` — Turns a resolved `Caller` into a CASL `Ability`, built per request from the declared rules the caller's role holds and the conditions those rules carry. It also provides the rule-level questions (route guards, per-row checks, credential creation) that the rest of the app asks. The rule keys come from `shared/authorization-keys.generated.yaml`, which the PHP twin also reads.
- `src/kernel/access/query.ts` — Compiles a caller's CASL rules into the MongoDB filter that restricts a read, so that the restriction is applied inside the query itself. It uses `@casl/mongoose`, which compiles the same rules the route guard reads. Modules therefore don't hand-write their own filter fragments, which could drift out of sync with the rules without any test failing. It fails closed: no matching rule gives CASL's `EMPTY_RESULT_QUERY` (a filter that matches nothing), never a missing filter. It is the kernel's one Mongo-specific file apart from `../outbox.ts`.
- `src/kernel/access/tenant.ts` — Defines the single constant that holds the one site's pinned `_id`. It lives in its own file so `permissions.ts` and the modules that also need the id can import it without creating a dependency cycle.
- `src/kernel/authentication.ts` — Declares the kernel's "who is making this request" port. A sign-in module installs an `AuthResolver` at boot, and credential modules install per-kind resolvers for machine credentials. This file holds the registries, the credential prefixes, and thin resolve wrappers that tolerate a build with no resolver installed. It exists so the kernel owns the dispatch between credential paths while sign-in and credential modules own what the credentials are.
- `src/kernel/config.ts` — Defines the kernel's configuration: the step-up (re-authentication) freshness windows that `requireFreshAuth` enforces, and the retry/retention policy for the transactional outbox relay. It lives at kernel level because any module with a money or identity route mounts `requireFreshAuth`, and modules may not reach into a sibling's config.
- `src/kernel/cookies.ts` — Defines the session cookie's name and the helpers that read it and parse the `Authorization: Bearer` header. The session cookie is a sign-in module's own credential. It is also the SSE-only auth path in `src/kernel/middlewares/authorizations.ts`. Reading an arbitrary cookie is left to `@infrastructure/http/cookies`.
- `src/kernel/events.ts` — In-process domain event bus. It lets two modules communicate when neither can import the other, so the import graph stays acyclic (`no-circular` in `.dependency-cruiser.cjs`). It is not a message broker: it has no durability, retry or replay.
- `src/kernel/middlewares/authorizations.ts` — Express guards built on the credential resolver in `kernel/authentication.ts`. They populate `request.authContext`, reject unauthenticated callers, check permission rules, and require a recent login. Every identity-guard refusal is logged. Refusals that name an attack, or that refuse a known caller, are also stored as audit rows. Guards take an action and a subject, never a role name. Role contents come from shared YAML data. Rules are declared in code beside the routes that use them. `assertDeclared` rejects any rule no module owns, so a typo in a mount fails at boot.
- `src/kernel/middlewares/locale-preview.ts` — Express middleware that lets staff preview a draft (switched-off) language's translated text. If the caller's first `Accept-Language` choice is a draft language and the caller may read drafts, the request is re-bound to that language. Everyone else keeps the live locale already chosen by `locale.ts`, with no error.
- `src/kernel/module-config.ts` — The boot-time configuration gate. It checks everything the application refuses to start without in a single pass, so a misconfigured deployment reports every mistake at once instead of one per restart. Modules declare their own config slices on their manifest. Config that belongs to no module, and that the kernel must not name because it must never name an adapter, is passed in by the caller as `appSlices`.
- `src/kernel/outbox.ts` — Implements the transactional outbox. A domain event is written as a Mongo row in the same transaction as the state change it announces. A relay publishes it afterwards. The in-process bus in `./events` has no durability, so this is the durable path for events that must not be lost.
- `src/kernel/permissions.ts` — Declares the authorization vocabulary at runtime: permission **rules** (one action on one subject, id `<action>:<subject>`), named **sets** (bundles of rules), and preset **roles** (lists of sets). It reads two shared YAML artefacts, `shared/authorization-keys.generated.yaml` and `shared/rules/authorization-roles.generated.yaml`. The PHP twin reads the same files. The principle is "roles are data, permissions are code": a deployment may not invent a rule, because a rule nothing checks grants nothing.
- `src/kernel/registry.ts` — The module registry: it turns the typed module list in `src/modules.ts` into a running application. A module is a typed manifest object that declares everything it needs the application to do for it. This file defines the types for those declarations, so infrastructure and kernel code can use module-provided behavior without importing `src/modules/*`. The list is generated from the module folders with `npm run regenerate`.
- `src/kernel/staff-read.ts` — Records the audit entry `admin.<resource>.viewed` when staff read someone else's record. A customer reading their own note is not an event. Only a caller who holds the resource's staff read rule (`readAll:<Subject>` or `read:<Subject>`) is recorded, and a session caller reading their own record is skipped. It covers detail reads only. A list would write one entry per page, and the entry that matters is the one naming a record.
- `src/kernel/translation.ts` — The kernel's "translation port": the hook through which read paths resolve user-authored content (a note's title, a page's description) into the caller's language. It also lets an owner's hard delete or erasure remove that content's translation rows. The translation module registers an implementation at startup, as a sign-in module does for `AuthResolver` in `src/kernel/authentication.ts`. Decorators over `createRepository` can then depend on the port without importing `src/modules/*`, which avoids import cycles.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
