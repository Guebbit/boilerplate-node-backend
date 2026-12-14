---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: shared/contracts/
files: 10
updated: 2026-12-14T09:38:42.614683+00:00
---

# shared/contracts/

## Purpose

`shared/contracts/` holds the root and cross-cutting pieces of the service's API contracts: OpenAPI, AsyncAPI and authorization keys. It also holds the Spectral lint rulesets that keep them consistent. Domain modules own their own fragments under `src/modules/<name>/`. This directory contains only the facts that belong to no single module, such as API-wide conventions and shared error codes. A bundler and `npm run regenerate` merge these roots with the module fragments into the full contracts.

## Key parts

- **OpenAPI root**: `openapi.root.yaml` is the OpenAPI 3.1.0 "Boilerplate API" document. It holds the API-wide conventions in `info.description` and the catalogue of error codes that no module owns. Module-specific operations and codes come from each module's `openapi.yaml`.
- **AsyncAPI sections**:
  - `asyncapi.root.yaml` is the preamble: document id, `info`, tags and default content type. It has no channels or servers.
  - `asyncapi.domain-events.yaml` declares events that belong to no module. Today that is only the outbox's `outbox.event_dead`. It is backend-only and never reaches the public contract.
  - `asyncapi.workers.yaml` is a standalone document for the `worker.*` queues (email delivery and image digesting). Webhook delivery is excluded because the webhooks module declares it.
- **Authorization keys**:
  - `authorization-keys.root.yaml` holds the version, action vocabulary, `implies`, scopes, step-up windows and the app-level `core` rules. It is spliced with per-module `src/modules/<name>/authorization.yaml` fragments by `npm run regenerate`. The same bytes are committed in the Node and PHP/Laravel backends, and both formatters exclude it so the copies cannot silently fork.
  - `authorization-keys.kernel.yaml` declares the `core` module's keys and permission sets for the `Translation` subject. This lets writing translated content be gated separately from the entity being translated.
- **Spectral rulesets**:
  - `spectral.yaml` extends `spectral:oas` with house rules for the OpenAPI contract: security declarations, 3.1 pitfalls, error and success body shapes, naming, and string limits.
  - `spectral.modules.yaml` extends it and switches off the rules that expect a whole deployment. It is used by `npm run lint:openapi:modules` on a single module.
  - `spectral.asyncapi.modules.yaml` is the async counterpart for single sections (`npm run lint:asyncapi:modules`).
  - `spectral.asyncapi.names.yaml` checks US English spelling of machine-read names in the bundled AsyncAPI (`npm run lint:asyncapi:names`).

## How it connects

- **`src/` and `src/modules/*`**: the roots here are merged with each module's `openapi.yaml`, `asyncapi.domain-events.yaml` and `authorization.yaml` fragments. The module Spectral rulesets and the `lint:*:modules` scripts lint those fragments (for example `src/modules/<name>/asyncapi.yaml`) against rules defined here. The notes and site modules are among the modules connected in the dependency graph.
- **`scripts/audit/`, `shared/cases/` and the repository root**: these are connected in the dependency graph. The provided evidence does not say how, beyond the root-level `npm run` scripts that drive the linting and `regenerate`.

## Where to start

- `openapi.root.yaml`: its `info.description` sets the API-wide conventions that every module's contract follows.
- `spectral.yaml`: it encodes the house rules mechanically, so it shows what a valid contract must look like.

## Connected modules
```mermaid
flowchart LR
    m_shared_contracts["shared/contracts/"]
    m_scripts_audit["scripts/audit/<br/>30 files"]
    m_shared_cases["shared/cases/<br/>12 files"]
    m_src["src/<br/>21 files"]
    m_src_modules_notes["src/modules/notes/<br/>52 files"]
    m_src_modules_site["src/modules/site/<br/>10 files"]
    m_shared_contracts --- m_scripts_audit
    m_shared_contracts --- m_shared_cases
    m_shared_contracts --- m_src
    m_shared_contracts --- m_src_modules_notes
    m_shared_contracts --- m_src_modules_site
    style m_shared_contracts stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scripts_audit|scripts/audit/]] · [[target-repo_shared_cases|shared/cases/]] · [[target-repo_src|src/]] · [[target-repo_src_modules_notes|src/modules/notes/]] · [[target-repo_src_modules_site|src/modules/site/]]

## Files
- `shared/contracts/asyncapi.domain-events.yaml` — AsyncAPI 3.0.0 contract for domain events that belong to no module. Today it declares only the outbox's own `outbox.event_dead`. Every other event is declared by its emitting module in `src/modules/<module>/asyncapi.domain-events.yaml` and merged into this section by the bundler. It is a backend-only section: it never reaches the public contract, so the paired frontend never sees it.
- `shared/contracts/asyncapi.root.yaml` — The preamble of the service's AsyncAPI 3.0.0 contract. It holds the facts about the service itself (document id, `info` prose, tags, default content type) so that domain modules don't restate them. It contains no channels or servers; those are owned by the sections that implement the events.
- `shared/contracts/asyncapi.workers.yaml` — A standalone AsyncAPI 3.0.0 document for the `worker.*` queues that belong to no domain: email delivery and image digesting. It sits beside the root contract rather than inside a module, because sending an email is a verb that no single domain owns. `info` exists only so the file is a valid document that `npm run lint:asyncapi:modules` can lint like a module's contract. Webhook delivery is deliberately excluded; it is webhooks' own queue, declared in the webhooks module's own internal AsyncAPI file.
- `shared/contracts/authorization-keys.kernel.yaml` — Declares the authorization keys (rules) and permission sets owned by the `core` module for the `Translation` subject. It exists so that writing translated content can be gated by its own key, separate from the entity being translated, so a rewording can never become a repricing or other value change.
- `shared/contracts/authorization-keys.root.yaml` — The root residual of the permission contract: it holds everything that is not owned by a single module (the version, the action vocabulary, `implies`, scopes, step-up windows, and the app-level `core` rules). It is spliced together with per-module fragments (`src/modules/<name>/authorization.yaml`) by `npm run regenerate` to produce the full bundle of every permission rule and permission set. The same bytes are committed in the Node and PHP/Laravel backends, and the file is excluded from both formatters to avoid a silent fork.
- `shared/contracts/openapi.root.yaml` — The root OpenAPI 3.1.0 document ("Boilerplate API", version `0.1.0`, AGPL-3.0-or-later) for a codegen-oriented, multi-project, multi-language contract (client/server stubs, DTOs, SDKs). It holds the API-wide conventions in `info.description` and the catalogue of error codes that belong to no single module. Module-specific operations and codes live in each module's own `openapi.yaml` fragment, which a bundler merges with this root.
- `shared/contracts/spectral.asyncapi.modules.yaml` — A Spectral ruleset (run by `npm run lint:asyncapi:modules`) for linting a single section of the async contract on its own. Sections such as `src/modules/<name>/asyncapi.yaml` and `shared/contracts/asyncapi.workers.yaml` are complete AsyncAPI documents but not complete APIs, so the rules that demand service-wide facts are switched off here. It is the async counterpart of `spectral.modules.yaml`.
- `shared/contracts/spectral.asyncapi.names.yaml` — A Spectral ruleset that checks that machine-read names in the bundled AsyncAPI contract are spelled in US English. It is run by `npm run lint:asyncapi:names`. It mirrors the `names-in-us-english-*` rules in `spectral.yaml` (AIP-190, Zalando #103). It deliberately has no `extends`, because the parser's own rules already run in `lint:asyncapi`. Only spelling is checked, and prose is not.
- `shared/contracts/spectral.modules.yaml` — Spectral ruleset for linting a single module's OpenAPI contract in isolation (`npm run lint:openapi:modules`). Each `src/modules/<name>/openapi.yaml` is a complete OpenAPI document but not a complete API, so this file extends the main ruleset and turns off only the rules that expect a document to describe the whole deployment.
- `shared/contracts/spectral.yaml` — Spectral lint configuration for the project's OpenAPI 3.1 contract. It extends the built-in `spectral:oas` ruleset and layers house rules on top, covering quality gates, security declarations, 3.1-specific pitfalls, error and success body shapes, naming conventions, and request string limits. It exists so that contract drift is caught mechanically rather than in review.

---
[[target-repo_INDEX|← target-repo index]]
