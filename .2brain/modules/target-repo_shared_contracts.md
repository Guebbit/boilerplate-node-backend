---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: shared/contracts/
files: 10
updated: 2026-12-19T04:54:45.820364+00:00
---

# shared/contracts/

## Purpose

`shared/contracts/` holds the service's machine-readable contracts and the lint rules that guard them. These are OpenAPI (HTTP), AsyncAPI (events and queues) and authorization-key (permission) documents. Modules contribute their own fragments under `src/modules/<name>/`. This directory holds only the root and cross-cutting residue that belongs to no single module. A bundler or `npm run regenerate` merges the pieces into the full contracts.

## Key parts

- **OpenAPI root**
  - `openapi.root.yaml` is the OpenAPI 3.1.0 "Boilerplate API" (version `0.1.0`) document.
  - It holds the API-wide conventions in `info.description` and the catalogue of error codes that no single module owns.
  - Modules add their own codes through their own `openapi.yaml` fragments.
- **AsyncAPI documents**
  - `asyncapi.root.yaml` is the preamble: document id, `info`, tags and default content type. It has no channels or servers.
  - `asyncapi.domain-events.yaml` declares domain events that belong to no module. Today that is only `outbox.event_dead`. Other events come from each module's `asyncapi.domain-events.yaml`. This section is backend-only and never reaches the public contract.
  - `asyncapi.workers.yaml` is a standalone document for the cross-cutting `worker.*` queues (email delivery and image digesting). Webhook delivery is excluded because the webhooks module declares it in its own `asyncapi.internal.yaml`.
- **Authorization keys**
  - `authorization-keys.root.yaml` is the root residual of the permission contract. It holds the version, action vocabulary, `implies`, scopes, step-up windows and the app-level `core` rules. `npm run regenerate` splices it with the per-module `authorization.yaml` fragments. The same bytes are committed in the Node and PHP/Laravel backends, and both formatters exclude the file so the two copies can't silently diverge.
  - `authorization-keys.kernel.yaml` declares the keys and key sets for the `Translation` subject, owned by `core`. Writing translated content can then be gated separately from changing the translated entity, whether or not `locales` is installed.
- **Spectral rulesets**
  - `spectral.yaml` is the main OpenAPI 3.1 ruleset. It extends `spectral:oas` with house rules for security, error and success bodies, naming and string limits.
  - `spectral.modules.yaml` extends it for linting one module's OpenAPI in isolation (`npm run lint:openapi:modules`) and disables the whole-deployment rules.
  - `spectral.asyncapi.modules.yaml` is the async counterpart. It lints each async section on its own and disables the service-wide rules.
  - `spectral.asyncapi.names.yaml` checks that names in the bundled AsyncAPI contract are in US English (`npm run lint:asyncapi:names`). It covers channels, messages, operations, schemas, properties and enum values, but not prose.

## How it connects

- **`src/` and `src/modules/*` (including `notes` and `site`)**: modules keep their own fragments (`openapi.yaml`, `asyncapi.yaml`, `asyncapi.domain-events.yaml`, `authorization.yaml`). These are merged with the roots here. The module-level Spectral rulesets here lint those fragments one at a time.
- **Repository root**: the `npm run` scripts (`regenerate`, `lint:openapi:modules`, `lint:asyncapi:modules`, `lint:asyncapi:names`) run the bundler and linters over these files.
- **`shared/cases/`**: the dependency graph links the two directories. The provided evidence doesn't say how they relate.

## Where to start

- `openapi.root.yaml`: shows the API-wide conventions and shared error codes that every module fragment builds on.
- `authorization-keys.root.yaml`: shows how permission vocabulary and the module-fragment splicing work, and why the file is byte-identical across backends.

## Connected modules
```mermaid
flowchart LR
    m_shared_contracts["shared/contracts/"]
    m_shared_cases["shared/cases/<br/>12 files"]
    m_src["src/<br/>21 files"]
    m_src_modules_notes["src/modules/notes/<br/>52 files"]
    m_src_modules_site["src/modules/site/<br/>10 files"]
    m_shared_contracts --- m_shared_cases
    m_shared_contracts --- m_src
    m_shared_contracts --- m_src_modules_notes
    m_shared_contracts --- m_src_modules_site
    style m_shared_contracts stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_shared_cases|shared/cases/]] · [[target-repo_src|src/]] · [[target-repo_src_modules_notes|src/modules/notes/]] · [[target-repo_src_modules_site|src/modules/site/]]

## Files
- `shared/contracts/asyncapi.domain-events.yaml` — AsyncAPI 3.0.0 contract for domain events that belong to no module. Today it declares only the outbox's own `outbox.event_dead`. Every other event is declared by its emitting module in `src/modules/<module>/asyncapi.domain-events.yaml` and merged into this section by the bundler. It is a backend-only section: it never reaches the public contract, so the paired frontend never sees it.
- `shared/contracts/asyncapi.root.yaml` — The preamble of the service's AsyncAPI 3.0.0 contract. It holds the facts about the service itself (document id, `info` prose, tags, default content type) so that domain modules don't restate them. It contains no channels or servers; those are owned by the sections that implement the events.
- `shared/contracts/asyncapi.workers.yaml` — A standalone AsyncAPI 3.0.0 document for the `worker.*` queues that belong to no domain: email delivery and image digesting. It sits beside the root contract so these cross-cutting queues aren't filed under whichever module enqueues the most jobs. Webhook delivery is deliberately excluded because it is webhooks' own queue, declared in that module's own AsyncAPI contract (`asyncapi.internal.yaml`).
- `shared/contracts/authorization-keys.kernel.yaml` — Declares the authorization keys (rules) and key sets for the `Translation` subject, owned by the `core` module. It exists so that writing translated content can be gated by its own permission, separate from the permission to change the translated entity itself, and so that gating works whether or not the `locales` module is installed.
- `shared/contracts/authorization-keys.root.yaml` — The root residual of the permission contract: it holds everything that is not owned by a single module (the version, the action vocabulary, `implies`, scopes, step-up windows, and the app-level `core` rules). It is spliced together with per-module fragments (`src/modules/<name>/authorization.yaml`) by `npm run regenerate` to produce the full bundle of every permission rule and permission set. The same bytes are committed in the Node and PHP/Laravel backends, and the file is excluded from both formatters to avoid a silent fork.
- `shared/contracts/openapi.root.yaml` — The root OpenAPI 3.1.0 document ("Boilerplate API", version `0.1.0`, AGPL-3.0-or-later) for a codegen-oriented, multi-project contract. It holds the API-wide conventions in `info.description` and the catalogue of error codes that belong to no single module. Modules declare their own codes in their own `openapi.yaml` fragments, and a bundler merges them with this root.
- `shared/contracts/spectral.asyncapi.modules.yaml` — Spectral ruleset behind `npm run lint:asyncapi:modules`. It lints each async-contract section (`src/modules/<name>/asyncapi.yaml` and `shared/contracts/asyncapi.workers.yaml`) on its own. Each section is a complete AsyncAPI document but not a complete API, so the rules that ask for service-wide facts are turned off. It is the async twin of `spectral.modules.yaml`.
- `shared/contracts/spectral.asyncapi.names.yaml` — A Spectral ruleset that checks that names in the bundled AsyncAPI contract are spelled in US English. It is run with `npm run lint:asyncapi:names`. It is the AsyncAPI counterpart of the `names-in-us-english-*` rules in `spectral.yaml` (AIP-190, Zalando #103). It covers channels, messages, operations, schemas, properties and enum values. Prose such as descriptions is not checked.
- `shared/contracts/spectral.modules.yaml` — Spectral ruleset for linting a single module's OpenAPI contract in isolation (`npm run lint:openapi:modules`). Each `src/modules/<name>/openapi.yaml` is a complete OpenAPI document but not a complete API, so this file extends the main ruleset and turns off only the rules that expect a document to describe the whole deployment.
- `shared/contracts/spectral.yaml` — Spectral lint configuration for the project's OpenAPI 3.1 contract. It extends the built-in `spectral:oas` ruleset and layers house rules on top, covering quality gates, security declarations, 3.1-specific pitfalls, error and success body shapes, naming conventions, and request string limits. It exists so that contract drift is caught mechanically rather than in review.

---
[[target-repo_INDEX|← target-repo index]]
