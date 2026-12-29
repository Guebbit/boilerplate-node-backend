---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/site/
files: 9
updated: 2026-12-29T05:34:28.186637+00:00
---

# src/modules/site/

## Purpose

The `site` module holds the identity of whoever runs the deployment: the operator's (provider's) name, postal address and contact details. A visitor is entitled to these before any sale or signup (e-Commerce Directive Art. 5(1), GDPR Art. 13(1)(a)). The module reads the identity from `NODE_LEGAL_*` environment variables. Once the five required variables are set, it publishes the identity as `operator` on `GET /config`, and other modules print it. The module has no routes and no persistence, and it refuses nothing at boot.

## Key parts

- **Wiring and manifest**
  - `module.ts` is the manifest entry. It publishes `operator` on `GET /config`.
  - `module.yaml` is the declarative manifest describing the module's role.
- **Configuration**
  - `config.ts` declares the `NODE_LEGAL_*` fields. Every field is optional, so a site runs without them and the frontend's pages show that the legal text is missing.
  - A module that legally needs the identity requires it in its own config check, using `requireOperator`.
- **Services** (`services/`)
  - `operator-identity.ts` builds the operator's identity from the live `siteConfig` slice.
  - `services/index.ts` is the barrel. It exposes the reads other modules make of the identity, and the check that requires it.
- **API contract**
  - `openapi.yaml` declares `paths: {}` and one schema, `Operator`.
  - `openapi.root.yaml` is a fragment that extends the root contract's `Config` schema (the `GET /config` response) with the operator identity. The bundler merges it in, and it is removed together with the module.
- **Frontend**
  - `frontend-links.yaml` declares named links to site pages and lists the static pages the module serves. Per its comment, the privacy notice is `site`'s page, and `users`' mails link to it.
- **Public surface**
  - `index.ts` is the only surface sibling modules may import from. It publishes the operator identity. `module.ts` and `config.ts` are deliberately not exported.

## How it connects

- **Sibling modules** import only from `index.ts`, to read and print the operator identity. They can also require it in their own config check through `requireOperator`.
- **`GET /config`**: the module extends the root contract's `Config` schema through `openapi.root.yaml`, so the identity reaches the frontend.
- **`users`**: its mails link to the privacy notice page that `site` owns (per the comment in `frontend-links.yaml`).
- **Graph dependencies**: `shared/`, `src/infrastructure/adapters/`, `src/infrastructure/config/`, `src/kernel/` and `src/types/` appear as connected modules. The `siteConfig` slice that `operator-identity.ts` reads comes from the config layer. The supplied files don't show the details of the other links.

## Where to start

- `services/operator-identity.ts`: how the identity is built from config, and why it exists.
- `index.ts`: what the module exposes to the rest of the codebase.
- `config.ts`: the environment variables the identity comes from.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_site["src/modules/site/"]
    m_shared["shared/<br/>35 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_types["src/types/<br/>5 files"]
    m_src_modules_site --- m_shared
    m_src_modules_site --- m_src_infrastructure_adapters
    m_src_modules_site --- m_src_infrastructure_config
    m_src_modules_site --- m_src_kernel
    m_src_modules_site --- m_src_types
    style m_src_modules_site stroke-width:3px
```

[[boilerplate-node-backend_shared|shared/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_types|src/types/]]

## Files
- `src/modules/site/config.ts` — Declares the `site` module's configuration: the operator's legal identity, supplied through `NODE_LEGAL_*` environment variables. Every field is optional, so a site runs without them and the frontend's pages show that the legal text is missing. A module that legally needs the identity requires it in its own config check (`requireOperator`).
- `src/modules/site/frontend-links.yaml` — A small YAML config for the `site` module's frontend. It declares named links to site pages and lists the static pages the module serves. A comment in the file says the privacy notice is `site`'s page and that `users`' mails link to it.
- `src/modules/site/index.ts` — Public barrel for the Site module. It is the only surface that sibling modules may import from. It publishes the operator identity that other modules print. The module's wiring (`module.ts`, `config.ts`) is deliberately not exported here.
- `src/modules/site/module.ts` — Manifest entry for the `site` module. It publishes the deployment's operator (provider) identity as `operator` on `GET /config` once the five required `NODE_LEGAL_*` variables are set. The module has no routes and no persistence, and it refuses nothing at boot.
- `src/modules/site/module.yaml` — Declarative manifest for the `site` module. It describes the module's role: it holds the operator identity (who runs the site), which `GET /config` publishes once it is set and which other modules print.
- `src/modules/site/openapi.root.yaml` — A module-owned OpenAPI fragment that extends the root contract's `Config` schema (the response of `GET /config`) with the operator's legal identity, once set. It is not a standalone document. The bundler merges it into the root contract, and it is removed together with the `site` module.
- `src/modules/site/openapi.yaml` — OpenAPI 3.1.0 contract for the `site` module. The module defines no routes (`paths: {}`). It owns one schema, `Operator`, which describes who runs the site. This is the provider identity a visitor is entitled to before any sale or signup (e-Commerce Directive Art. 5(1), GDPR Art. 13(1)(a)).
- `src/modules/site/services/index.ts` — Barrel file for the `site` module's services. It exposes the reads other modules make of the operator's identity, and the check that requires it. The implementation lives in `./operator-identity`. The file's doc comment points to `docs/modules/site.md#operator-identity`.
- `src/modules/site/services/operator-identity.ts` — Builds the site operator's legal identity (name, postal address, contact details) from the live `siteConfig` slice. It exists to satisfy the provider-identity disclosure that visitors are entitled to (e-Commerce Directive Art. 5(1), GDPR Art. 13(1)(a)). `GET /config` publishes the result, and other modules print it.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
