---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: shared/contracts/
files: 10
updated: 2026-12-24T23:47:58.765612+00:00
---

# shared/contracts/

## Purpose

`shared/contracts/` holds the service's root contract documents and lint rulesets. These are the API-wide facts that belong to no single domain module: the OpenAPI root, the AsyncAPI preamble, domain-less event and worker-queue contracts, and the shared permission model. Per-module fragments (`src/modules/<name>/…`) are bundled with these roots to produce the full contracts, and the Spectral rulesets here keep both the fragments and the bundles consistent.

## Key parts

- **OpenAPI root**
  - `openapi.root.yaml` is the OpenAPI 3.1.0 "Boilerplate API" document, version `0.1.0`. It is meant for codegen across projects and languages. It carries the API-wide conventions in prose and the error-code catalogue. Per-module `openapi.yaml` fragments are bundled with it.
- **AsyncAPI sections**
  - `asyncapi.root.yaml` is the preamble: document id, `info` prose, tags and default content type. It declares no channels or servers.
  - `asyncapi.domain-events.yaml` holds events that belong to no module. Today that is only `outbox.event_dead`. It is backend-only and never reaches the public contract.
  - `asyncapi.workers.yaml` is a standalone document for domain-less `worker.*` queues, such as email and image digesting. Webhook delivery is excluded because it has its own queue under `src/modules/notes/`.
- **Permission model**
  - `authorization-keys.root.yaml` holds the shared vocabulary, scopes, step-up tiers, design rules and the app-level `core` rules. `npm run regenerate` splices it with each module's `authorization.yaml` fragment to produce the bundle. It is committed byte-identical in `boilerplate-node-backend` and `boilerplate-php-laravel-backend`.
  - `authorization-keys.kernel.yaml` declares the `core` module's keys and permission sets for the `Translation` subject, so translating an entity's fields can be granted separately from changing the entity.
- **Spectral rulesets**
  - `spectral.yaml` is the main OpenAPI 3.1 ruleset. It extends `spectral:oas` and adds house rules for security posture, problem-document errors, naming and bounded request strings.
  - `spectral.modules.yaml` extends the main ruleset for single-module OpenAPI files, turning off only the rules that expect a whole-deployment document (`npm run lint:openapi:modules`).
  - `spectral.asyncapi.modules.yaml` is the async counterpart for single AsyncAPI sections. It turns off only the rules that would make a section restate service-wide facts (`npm run lint:asyncapi:modules`).
  - `spectral.asyncapi.names.yaml` is a standalone ruleset that checks machine-read names in the bundled AsyncAPI contract for US English spelling (`npm run lint:asyncapi:names`). It deliberately has no `extends`, and it doesn't check prose.

## How it connects

- **`src/modules/*` (including `notes` and `site`)**: modules own the fragments that these roots are merged with. These are `openapi.yaml`, `asyncapi.domain-events.yaml`, `asyncapi.yaml` and `authorization.yaml`. The root files hold only what no module owns. The `notes` module also owns the webhook-delivery queue that `asyncapi.workers.yaml` leaves out.
- **Repository root**: the npm scripts (`regenerate`, `lint:openapi:modules`, `lint:asyncapi:modules`, `lint:asyncapi:names`, `lint:asyncapi`) run these files. The docs name `npm run regenerate` as the bundler, and the repo-level `spectral.yaml` is referenced as the base for the name rules.
- **`src/`, `scripts/audit/`, `shared/cases/`, `shared/rules/`**: these are listed as dependency-graph neighbours. The supplied material doesn't describe the specifics of those links, so I haven't characterized them.

## Where to start

- `openapi.root.yaml`: its prose sets the API-wide conventions and error-code catalogue that every module fragment builds on.
- `spectral.yaml`: it shows the house rules every contract must follow. Read `authorization-keys.root.yaml` next if you work on permissions.

## Connected modules
```mermaid
flowchart LR
    m_shared_contracts["shared/contracts/"]
    m_scripts_audit["scripts/audit/<br/>27 files"]
    m_shared_cases["shared/cases/<br/>12 files"]
    m_shared_rules["shared/rules/<br/>27 files"]
    m_src["src/<br/>21 files"]
    m_src_modules_notes["src/modules/notes/<br/>53 files"]
    m_src_modules_site["src/modules/site/<br/>10 files"]
    m_shared_contracts --- m_scripts_audit
    m_shared_contracts --- m_shared_cases
    m_shared_contracts --- m_shared_rules
    m_shared_contracts --- m_src
    m_shared_contracts --- m_src_modules_notes
    m_shared_contracts --- m_src_modules_site
    style m_shared_contracts stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts_audit|scripts/audit/]] · [[boilerplate-node-backend_shared_cases|shared/cases/]] · [[boilerplate-node-backend_shared_rules|shared/rules/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]] · [[boilerplate-node-backend_src_modules_site|src/modules/site/]]

## Files
- `shared/contracts/asyncapi.domain-events.yaml` — AsyncAPI 3.0.0 contract for domain events that belong to no module. Today it declares only the outbox's own `outbox.event_dead`. Every other event is declared by its emitting module in `src/modules/<module>/asyncapi.domain-events.yaml` and merged into this section by the bundler. It is a backend-only section: it never reaches the public contract, so the paired frontend never sees it.
- `shared/contracts/asyncapi.root.yaml` — The preamble of the service's AsyncAPI 3.0.0 contract. It holds the facts about the service itself (document id, `info` prose, tags, default content type) so that domain modules don't restate them. It contains no channels or servers; those are owned by the sections that implement the events.
- `shared/contracts/asyncapi.workers.yaml` — A standalone AsyncAPI 3.0.0 document for the `worker.*` queues that belong to no domain, such as email and image digesting. It is the async counterpart of what `openapi.root.yaml` files under `system`. It sits beside the root contract so these queues don't have to live inside whichever domain enqueues the most jobs. Webhook delivery is excluded, because it has its own queue in `src/modules/notes/asyncapi.domain-events.yaml`.
- `shared/contracts/authorization-keys.kernel.yaml` — Declares the authorization keys (rules) and permission sets owned by the `core` module for the `Translation` subject. It makes translating an entity's fields a separately grantable permission, distinct from changing the entity itself.
- `shared/contracts/authorization-keys.root.yaml` — The root residual of the permission-model contract: it holds the vocabulary, scopes, step-up tiers and design rules shared by every module, plus the app-level `core` rules. `npm run regenerate` splices it with one `src/modules/<name>/authorization.yaml` fragment per module to produce the bundle. It is committed byte-identical in `boilerplate-node-backend` and `boilerplate-php-laravel-backend`, so both backends share one permission model.
- `shared/contracts/openapi.root.yaml` — The root OpenAPI 3.1.0 document ("Boilerplate API", version `0.1.0`, AGPL-3.0-or-later) for a codegen-oriented contract meant for multi-project, multi-language use (client/server stubs, DTOs, SDKs). It holds the API-wide conventions in prose and the error-code catalogue that belongs to no single module. Per-module `openapi.yaml` fragments are bundled with it.
- `shared/contracts/spectral.asyncapi.modules.yaml` — A Spectral ruleset (run via `npm run lint:asyncapi:modules`) for linting a single section of the AsyncAPI contract on its own. Sections such as `src/modules/<name>/asyncapi.yaml` and `shared/contracts/asyncapi.workers.yaml` are complete AsyncAPI documents but not complete APIs. Service-wide facts (tag list, id, `info` prose) are declared once in `asyncapi.root.yaml`. This ruleset turns off only the rules that would make a section restate those facts. It is the async counterpart of `spectral.modules.yaml`.
- `shared/contracts/spectral.asyncapi.names.yaml` — A standalone Spectral ruleset, run via `npm run lint:asyncapi:names`, that checks machine-read names in the bundled AsyncAPI contract are spelled in US English. It is the twin of the `names-in-us-english-*` rules in `spectral.yaml` (AIP-190, Zalando #103). It has no `extends` on purpose: the parser's own rules already run in `lint:asyncapi`, and this file only checks spelling. Prose is not checked.
- `shared/contracts/spectral.modules.yaml` — Spectral ruleset for linting a single module's OpenAPI document (`src/modules/<name>/openapi.yaml`) on its own, run via `npm run lint:openapi:modules`. Each module file is a valid OpenAPI document but not a complete API, so this ruleset extends the main ruleset and turns off only the rules that expect a document to describe the whole deployment.
- `shared/contracts/spectral.yaml` — Spectral lint configuration for the project's OpenAPI 3.1 contracts. It extends the built-in `spectral:oas` ruleset and adds house rules. These rules enforce a declared security posture, problem-document error bodies, naming conventions, and bounded request strings.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
