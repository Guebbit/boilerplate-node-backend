---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/modules/site/
files: 10
updated: 2026-12-14T09:41:01.294993+00:00
---

# src/modules/site/

## Purpose

The `site` module publishes the deployment operator's legal identity (name, postal address, contact details), which visitors are entitled to see before any sale or signup (e-Commerce Directive Art. 5(1), GDPR Art. 13(1)(a)). The identity comes from `NODE_LEGAL_*` environment variables. The module has no routes and no persistence, and it never refuses to boot. Without the variables the site runs, and the frontend shows that the legal text is missing.

## Key parts

- **Configuration** (`config.ts`): declares the `NODE_LEGAL_*` variables. Every field is optional.
- **Manifest and wiring** (`module.ts`): adds the `operator` member to the `GET /config` response once the five required variables are set. If they are not all set, `operator` is omitted rather than published half-built.
- **Operator identity service** (`services/operator-identity.ts`, `services/index.ts`): builds the identity from the live `siteConfig` slice. It provides these readers and checks:
  - `operatorIdentity`
  - `operatorIdentityIfSet`
  - `requireOperator`, a config check that a module legally needing the identity (for example one selling goods or services) adds to its own config check.
- **Public barrel** (`index.ts`): the only surface sibling modules may import from. It publishes the operator identity. `module.ts` and `config.ts` are deliberately not exported.
- **API contract** (`openapi.yaml`, `openapi.root.yaml`):
  - `openapi.yaml` has empty `paths` and defines the `Operator` schema.
  - `openapi.root.yaml` is a fragment that extends the root contract's `Config` schema with the operator (via `ConfigSite`). It is merged by the bundler and removed together with the module.
- **Frontend links** (`frontend-links.yaml`): exposes the site's privacy notice as a named link and lists the static pages the site serves. The `users` module's mails link to the privacy notice through it.
- **Tests** (`tests/`):
  - A contract test covers the `operator` member of `GET /config`: published when the variables are set, omitted when they are not, never half-built.
  - A unit test covers boot without an operator, the two readers, and `requireOperator`.

## How it connects

- **Other modules**: they read the operator identity through the `index.ts` barrel. The `users` module references the privacy-notice link declared in `frontend-links.yaml`.
- **`src/infrastructure/config/`**: the module's config feeds the live `siteConfig` slice that the identity service reads.
- **`shared/contracts/` and the root contract**: `openapi.root.yaml` extends the root `Config` schema, which is the response of `GET /config`.
- **`src/kernel/` and `src/infrastructure/adapters/`**: these are listed as graph dependencies, and the files above do not show how they are used.
- **`shared/rules/`**: also listed as a graph dependency, with no usage shown in the files above.

## Where to start

- `services/operator-identity.ts`: the core logic of how the identity is built from the env-driven config.
- `module.ts`: shows how the identity reaches `GET /config` and the all-or-nothing publishing rule. Read `index.ts` alongside it to see what is exposed to other modules.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_site["src/modules/site/"]
    m_shared_contracts["shared/contracts/<br/>10 files"]
    m_shared_rules["shared/rules/<br/>27 files"]
    m_src["src/<br/>21 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_site --- m_shared_contracts
    m_src_modules_site --- m_shared_rules
    m_src_modules_site --- m_src
    m_src_modules_site --- m_src_infrastructure_adapters
    m_src_modules_site --- m_src_infrastructure_config
    m_src_modules_site --- m_src_kernel
    style m_src_modules_site stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_shared_contracts|shared/contracts/]] · [[target-repo_shared_rules|shared/rules/]] · [[target-repo_src|src/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_config|src/infrastructure/config/]] · [[target-repo_src_kernel|src/kernel/]]

## Files
- `src/modules/site/config.ts` — Declares the `site` module's configuration: the operator's legal identity, supplied through `NODE_LEGAL_*` environment variables. Every field is optional, so a site runs without them and the frontend's pages show that the legal text is missing. A module that legally needs the identity requires it in its own config check (`requireOperator`).
- `src/modules/site/frontend-links.yaml` — Declares the frontend links and static pages owned by the `site` module. It exposes the site's privacy notice as a named link so other modules (notably `users`, whose mails link to it) can reference it, and lists the static pages the site serves.
- `src/modules/site/index.ts` — Public barrel for the Site module. It is the only surface that sibling modules may import from. It publishes the operator identity that other modules print. The module's wiring (`module.ts`, `config.ts`) is deliberately not exported here.
- `src/modules/site/module.ts` — Manifest entry for the `site` module. It publishes the deployment's operator (provider) identity as the `operator` member of `GET /config` once the five required `NODE_LEGAL_*` variables are set. The module has no routes and no persistence, and it refuses nothing at boot.
- `src/modules/site/openapi.root.yaml` — A module-owned OpenAPI fragment that extends the root contract's `Config` schema (the response of `GET /config`) with the operator's legal identity, once set. It is not a standalone document. The bundler merges it into the root contract, and it is removed together with the `site` module.
- `src/modules/site/openapi.yaml` — OpenAPI 3.1.0 contract for the `site` module (version `0.1.0`). The module defines a schema rather than an endpoint: `paths` is empty, and the file exists to describe `Operator`, the provider identity a visitor is entitled to see before any sale or signup (e-Commerce Directive Art. 5(1), GDPR Art. 13(1)(a)). `Operator` is what `GET /config` carries as `operator`, through `ConfigSite` in `openapi.root.yaml`.
- `src/modules/site/services/index.ts` — Barrel file for the `site` module's services. It exposes the reads other modules make of the operator's identity, and the check that requires it. The implementation lives in `./operator-identity`. The file's doc comment points to `docs/modules/site.md#operator-identity`.
- `src/modules/site/services/operator-identity.ts` — Builds the site operator's legal identity (name, postal address, contact details) from the live `siteConfig` slice. It exists to satisfy the provider-identity disclosure that visitors are entitled to (e-Commerce Directive Art. 5(1), GDPR Art. 13(1)(a)). `GET /config` publishes the result, and other modules print it.
- `src/modules/site/tests/contract/operator.contract.test.ts` — Contract tests for the `operator` member of the `GET /config` response. They check three behaviours: the operator is published once the five required `NODE_LEGAL_*` variables are set, it is omitted when they are not, and it is never published half-built.
- `src/modules/site/tests/unit/operator-identity.test.ts` — Unit tests for the site module's operator identity: the legal entity details read live from `NODE_LEGAL_*` environment variables. They cover boot behavior (the site boots without an operator), the `operatorIdentity` and `operatorIdentityIfSet` readers, and the `requireOperator` check that a module selling goods or services adds. Only env reads are involved, so a unit suite is sufficient.

---
[[target-repo_INDEX|← target-repo index]]
