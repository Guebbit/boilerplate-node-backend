---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/site/
files: 10
updated: 2026-12-24T23:49:45.605593+00:00
---

# src/modules/site/

## Purpose

The `site` module publishes who runs the deployment: the operator's legal identity (name, postal address, contact details). Visitors are entitled to this provider identity before any sale or signup (e-Commerce Directive Art. 5(1), GDPR Art. 13(1)(a)). The module has no routes, no persistence, and refuses nothing at boot. A site runs fine without the identity, and the frontend's pages then show that the legal text is missing.

## Key parts

- **Configuration** (`config.ts`): Declares the optional `NODE_LEGAL_*` environment variables that hold the operator's identity. Every field is optional.
- **Operator identity service** (`services/operator-identity.ts`, `services/index.ts`): Builds the identity from the live `siteConfig` slice. The barrel exposes the readers `operatorIdentity` and `operatorIdentityIfSet`, plus `requireOperator`. A module that legally needs the identity (for example, one selling goods or services) adds `requireOperator` to its own config check.
- **Manifest** (`module.ts`): Registers the module and publishes `operator` on `GET /config`. It does so only once all five required `NODE_LEGAL_*` variables are set, and never publishes a half-built identity.
- **Contracts** (`openapi.yaml`, `openapi.root.yaml`):
  - `openapi.yaml` has `paths: {}` and defines the `Operator` schema.
  - `openapi.root.yaml` is a fragment that extends the root contract's `Config` schema with the operator. The bundler merges it in, and it is removed together with the module.
- **Frontend config** (`frontend-links.yaml`): Declares named links to site pages and lists the static pages the module serves. The privacy notice is `site`'s page, and `users`' mails link to it.
- **Public surface** (`index.ts`): The only barrel sibling modules may import from. It publishes the operator identity and deliberately does not export `module.ts` or `config.ts`.
- **Tests** (`tests/`):
  - `tests/contract/operator.contract.test.ts` covers `GET /config`. It checks that the operator is published when the variables are set, omitted when they aren't, and never half-built.
  - `tests/unit/operator-identity.test.ts` covers boot without an operator, the two readers, and `requireOperator`. It needs only env reads, so a unit suite is enough.

## How it connects

- **`src/infrastructure/config/`**: The `siteConfig` slice is read live from environment variables. The identity service builds on it.
- **`shared/contracts/`**: The root contract's `Config` schema (the `GET /config` response) is what `openapi.root.yaml` extends. The bundler merges the fragment into that contract.
- **Sibling modules**: They import only from `index.ts`, and they print the operator identity. For example, `users`' mails link to `site`'s privacy notice page, and selling modules call `requireOperator` in their own config checks.
- The module graph also lists `src/`, `src/kernel/`, `src/infrastructure/adapters/` and the repository root. The evidence given here doesn't describe specific interactions with them beyond the module being registered through its manifest.

## Where to start

- `services/operator-identity.ts`: The core logic. It shows how the identity is built from env config and when it counts as "set".
- `index.ts`: Shows exactly what other modules can import. Read it together with `module.ts` to see how the operator reaches `GET /config`.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_site["src/modules/site/"]
    m_shared_contracts["shared/contracts/<br/>10 files"]
    m_src["src/<br/>21 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_site --- m_shared_contracts
    m_src_modules_site --- m_src
    m_src_modules_site --- m_src_infrastructure_adapters
    m_src_modules_site --- m_src_infrastructure_config
    m_src_modules_site --- m_src_kernel
    style m_src_modules_site stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_shared_contracts|shared/contracts/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]]

## Files
- `src/modules/site/config.ts` — Declares the `site` module's configuration: the operator's legal identity, supplied through `NODE_LEGAL_*` environment variables. Every field is optional, so a site runs without them and the frontend's pages show that the legal text is missing. A module that legally needs the identity requires it in its own config check (`requireOperator`).
- `src/modules/site/frontend-links.yaml` — A small YAML config for the `site` module's frontend. It declares named links to site pages and lists the static pages the module serves. A comment in the file says the privacy notice is `site`'s page and that `users`' mails link to it.
- `src/modules/site/index.ts` — Public barrel for the Site module. It is the only surface that sibling modules may import from. It publishes the operator identity that other modules print. The module's wiring (`module.ts`, `config.ts`) is deliberately not exported here.
- `src/modules/site/module.ts` — Manifest entry for the `site` module. It publishes the deployment's operator (provider) identity as `operator` on `GET /config`, once the deployment has set the five required `NODE_LEGAL_*` variables. The module has no routes and no persistence, and it refuses nothing at boot.
- `src/modules/site/openapi.root.yaml` — A module-owned OpenAPI fragment that extends the root contract's `Config` schema (the response of `GET /config`) with the operator's legal identity, once set. It is not a standalone document. The bundler merges it into the root contract, and it is removed together with the `site` module.
- `src/modules/site/openapi.yaml` — OpenAPI 3.1.0 contract for the `site` module. The module defines no routes (`paths: {}`). It owns one schema, `Operator`, which describes who runs the site. This is the provider identity a visitor is entitled to before any sale or signup (e-Commerce Directive Art. 5(1), GDPR Art. 13(1)(a)).
- `src/modules/site/services/index.ts` — Barrel file for the `site` module's services. It exposes the reads other modules make of the operator's identity, and the check that requires it. The implementation lives in `./operator-identity`. The file's doc comment points to `docs/modules/site.md#operator-identity`.
- `src/modules/site/services/operator-identity.ts` — Builds the site operator's legal identity (name, postal address, contact details) from the live `siteConfig` slice. It exists to satisfy the provider-identity disclosure that visitors are entitled to (e-Commerce Directive Art. 5(1), GDPR Art. 13(1)(a)). `GET /config` publishes the result, and other modules print it.
- `src/modules/site/tests/contract/operator.contract.test.ts` — Contract tests for the `operator` member of the `GET /config` response. They check three behaviours: the operator is published once the five required `NODE_LEGAL_*` variables are set, it is omitted when they are not, and it is never published half-built.
- `src/modules/site/tests/unit/operator-identity.test.ts` — Unit tests for the site module's operator identity: the legal entity details read live from `NODE_LEGAL_*` environment variables. They cover boot behavior (the site boots without an operator), the `operatorIdentity` and `operatorIdentityIfSet` readers, and the `requireOperator` check that a module selling goods or services adds. Only env reads are involved, so a unit suite is sufficient.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
