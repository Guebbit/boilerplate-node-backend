---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/
files: 15
updated: 2026-12-29T06:49:48.815058+00:00
---

# src/modules/

## Purpose

`src/modules/` holds feature modules that plug into the backend. This page covers two small ones, `antibot` and `site`. Both feed the public `GET /config` response. `antibot` tells a frontend which human-challenge provider is active, and it serves the challenge itself for self-hosted providers. `site` publishes the operator's legal identity, which the frontend and other modules display.

## Key parts

- **antibot**
  - `module.ts` is the manifest. It publishes the active human-challenge provider so a frontend knows whether to render a widget before a guarded form is submitted. The enforcing middleware, `humanChallengeGate`, lives elsewhere and is not part of this module.
  - `service.ts` builds the module's contribution to `GET /config`. That contribution covers the active provider, the public parameters needed to render its widget, and a summary of the other antibot "rungs" (identity budgets and email policy).
  - `routes.ts` and `controllers/get-antibot-challenge.ts` expose the one public route, `GET /antibot/challenge`. A self-hosted provider's widget calls it to fetch the work to solve. Vendor-hosted providers supply their own challenges and never reach it.
  - `index.ts` is the public barrel. It exports only the service that `GET /config` composes.
- **site**
  - `config.ts` declares the optional `NODE_LEGAL_*` environment variables that describe the operator. The site runs without them.
  - `module.ts` publishes the operator identity as `operator` on `GET /config`. It does this only once the five required `NODE_LEGAL_*` variables are set. The module has no routes or persistence and refuses nothing at boot.
  - `services/operator-identity.ts` builds the identity (name, postal address, contact details) from the live `siteConfig` slice. `services/index.ts` re-exports it, and `index.ts` publishes it to sibling modules.
  - `frontend-links.yaml` declares named links that other modules can reference, and lists the static pages the site serves.
- **Contracts (both modules)**
  - `openapi.yaml` is each module's own contract. `antibot` declares its one operation, its error code and its schemas. `site` declares `paths: {}` and owns only the `Operator` schema.
  - `openapi.root.yaml` is a fragment that the bundler merges into the root contract. It extends the `Config` schema returned by `GET /config`. It is removed along with the module.

## How it connects

- Each module's `index.ts` barrel is the only surface a sibling module may import. `antibot` exports its config service, and `site` exports the operator identity.
- Both modules contribute to the root `GET /config` contract. `openapi.root.yaml` extends the root `Config` schema (`ConfigSite` for `site`), and the bundler merges the fragment in.
- `site`'s operator identity is read live from `siteConfig`, which comes from the configuration layer in `src/infrastructure/config/`. The route and controller in `antibot` sit on the HTTP layer in `src/infrastructure/http/`.
- The dependency graph also links this directory to `src/kernel/`, `shared/`, `src/infrastructure/adapters/` and `src/modules/users/`. The evidence here doesn't show how each of those is used.

## Where to start

- `src/modules/antibot/service.ts` shows how a module assembles its part of `GET /config`.
- `src/modules/site/services/operator-identity.ts` shows how configuration becomes the published operator identity. Read `src/modules/site/module.ts` next for the conditions under which it is published.

## Connected modules
```mermaid
flowchart LR
    m_src_modules["src/modules/"]
    m_shared["shared/<br/>35 files"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_users["src/modules/users/<br/>38 files"]
    m_src_modules --- m_shared
    m_src_modules --- m_src_infrastructure
    m_src_modules --- m_src_infrastructure_adapters
    m_src_modules --- m_src_infrastructure_config
    m_src_modules --- m_src_infrastructure_http
    m_src_modules --- m_src_kernel
    m_src_modules --- m_src_modules_users
    style m_src_modules stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_shared|shared/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_users|src/modules/users/]]

## Files
- `src/modules/antibot/controllers/get-antibot-challenge.ts` — Express controller for the public `GET /antibot/challenge` route. It is the endpoint a self-hosted antibot provider's widget calls to fetch a challenge (work to solve). Vendor-hosted providers supply their own challenges and never reach this route.
- `src/modules/antibot/index.ts` — Public barrel for the `antibot` module. It is the only surface a sibling module may import. It publishes the service that `GET /config` composes and nothing else.
- `src/modules/antibot/module.ts` — Manifest for the `antibot` module. It publishes which human-challenge provider is active, so a frontend knows whether to render a challenge widget before submitting a guarded form. The gate that enforces the challenge (`humanChallengeGate`) is a separate cross-cutting middleware and is not part of this module.
- `src/modules/antibot/openapi.root.yaml` — An OpenAPI fragment that extends the root contract's `Config` schema (returned by `GET /config`) with the `antibot` module's human-challenge setup. A client reads this before submitting a guarded form. It isn't a standalone OpenAPI document. The bundler merges it into the root contract, and it is removed along with the module.
- `src/modules/antibot/openapi.yaml` — OpenAPI 3.1.0 contract (v0.1.0) for the antibot module. It declares the module's single HTTP operation, its error code, and the schemas it owns. These describe the human-check challenge a protected form asks for before it submits.
- `src/modules/antibot/routes.ts` — Route table for the antibot module. It exposes one public route: the challenge a self-hosted antibot provider issues, which supplies the work needed to render that provider's widget. What the client actually renders is determined by `antibot` on `GET /config`, not by this file.
- `src/modules/antibot/service.ts` — Supplies the antibot module's contribution to `GET /config`. It reports which human-challenge provider is active, the public parameters the client needs to render that provider's widget, and a summary of the other antibot "rungs" (identity budgets and email policy).
- `src/modules/site/config.ts` — Declares the `site` module's configuration: the operator's legal identity, supplied through `NODE_LEGAL_*` environment variables. Every field is optional. A site runs without them, and the frontend's pages then say the legal text is missing.
- `src/modules/site/frontend-links.yaml` — A small YAML config for the `site` module. It declares named links that other modules can reference, and lists the static pages the site serves.
- `src/modules/site/index.ts` — Public barrel for the Site module. It is the only surface a sibling module may import from this module. It publishes the operator identity that other modules print. The module's wiring (`module.ts`, `config.ts`) is deliberately not exported here.
- `src/modules/site/module.ts` — Manifest entry for the `site` module. It publishes the operator (provider) identity of the deployment as an `operator` member of `GET /config`, once the deployment has set the five required `NODE_LEGAL_*` variables. The module has no routes and no persistence, and it refuses nothing at boot.
- `src/modules/site/openapi.root.yaml` — An OpenAPI fragment owned by the `site` module. It extends the root contract's `Config` schema (returned by `GET /config`) with the operator's legal identity, once that identity is set. It is not a standalone document. The bundler merges it into the root contract, and it is removed along with the module.
- `src/modules/site/openapi.yaml` — Module contract for the `site` module. It declares no routes (`paths: {}`). It only owns the `Operator` schema, which describes who runs the site: the provider identity a visitor is entitled to see before any sale or signup (e-Commerce Directive Art. 5(1), GDPR Art. 13(1)(a)). `GET /config` carries it as `operator`, through `ConfigSite` in `openapi.root.yaml`.
- `src/modules/site/services/index.ts` — Barrel file for the `site` module's services. Its doc comment describes them as the reads other modules make of the operator's identity, plus the check that requires it. It re-exports these from `./operator-identity` and contains no logic of its own.
- `src/modules/site/services/operator-identity.ts` — Builds the site operator's legal identity (name, postal address, contact details) from the live `siteConfig` slice. This is the provider information a visitor is entitled to under e-Commerce Directive Art. 5(1) and GDPR Art. 13(1)(a). `GET /config` publishes it, and other modules print it.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
