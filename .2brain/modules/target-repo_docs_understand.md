---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docs/understand/
files: 65
updated: 2026-12-19T06:41:15.393871+00:00
---

# docs/understand/

## Purpose

`docs/understand/` is the conceptual layer of the documentation. Its pages explain how the system is built and why: architecture, layering, request handling, data stores, messaging, security, and cross-cutting concerns. It is explanatory material to read, not a how-to or operations runbook. Pages are mostly typed `concept`, plus a few `reference` pages.

## Key parts

- **Architecture and layering**: `architecture.md`, `layers.md`, `layers-quick-map.md`, `domain-layer.md`, `domain-layer-folder.md`, `observability-layer.md`.
- **Modules**: `modules.md`, `modules-graph.md`, `modules-tiers.md`, `modules-template.md`. These cover how the code is split into modules, how they depend on each other, how they are tiered, and the template for a new one.
- **Request handling**: `request-flow.md`, `request-flow-strategies.md`, `request-flow-errors.md`, `request-input.md`, `api-standards.md`, `idempotency.md`.
- **Authorization**: `authorization.md`, `authorization-model.md`, `authorization-people.md`.
- **Data and persistence**: `mongodb-mongoose.md`, `data-protection.md`, `data-retention.md`, `data-retention-accounts.md`, `branches-and-forks.md`.
- **Redis cache**: `redis-cache.md`, `redis-cache-keys.md`, `redis-cache-refresh.md`, `redis-cache-workers.md`.
- **Messaging and async work**: `rabbitmq.md`, `rabbitmq-usage.md`, `outbox.md`.
- **Cross-cutting concerns**: `events-and-logging.md`, `analytics.md`, `i18n.md`, `email-and-rendering.md`, `image-processing.md`, `external-services.md`.
- **Reference pages**: `extension-points.md` and `mechanisms.md`.
- **Navigation**: `reading-path.md` suggests an order in which to read the pages.
- **Subfolder**: `defences/` is a separate documentation module. The page list above was truncated (25 more files not shown).

## How it connects

- **`docs/understand/defences/`**: a subfolder of this module that the dependency graph treats as its own module. This module is linked to it.
- **`docs/modules/`**: the module-oriented pages here (`modules.md`, `modules-graph.md`, `modules-tiers.md`, `modules-template.md`) are linked to this directory.
- **`docs/operate/` and `docs/reference/`**: sibling documentation areas that link to and from these concept pages. The graph shows the relationship but not its details.
- **`scripts/audit/`**: connected in the dependency graph. Nothing I could see says how, and I could not read the files.
- **Repository root (`/`)**: also connected in the dependency graph.

## Where to start

- `reading-path.md`: the guided order for the rest of the pages.
- `architecture.md`: the overall picture. Follow it with `layers-quick-map.md` for a fast map of the layers.

## Connected modules
```mermaid
flowchart LR
    m_docs_understand["docs/understand/"]
    m_docs_modules["docs/modules/<br/>22 files"]
    m_docs_operate["docs/operate/<br/>38 files"]
    m_docs_reference["docs/reference/<br/>21 files"]
    m_docs_understand_defences["docs/understand/defences/<br/>21 files"]
    m_scripts_audit["scripts/audit/<br/>29 files"]
    m_docs_understand --- m_docs_modules
    m_docs_understand --- m_docs_operate
    m_docs_understand --- m_docs_reference
    m_docs_understand --- m_docs_understand_defences
    m_docs_understand --- m_scripts_audit
    style m_docs_understand stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_docs_modules|docs/modules/]] · [[target-repo_docs_operate|docs/operate/]] · [[target-repo_docs_reference|docs/reference/]] · [[target-repo_docs_understand_defences|docs/understand/defences/]] · [[target-repo_scripts_audit|scripts/audit/]]

## Files
- `docs/understand/analytics.md` — type: concept
- `docs/understand/api-standards.md` — type: concept
- `docs/understand/architecture.md` — type: concept
- `docs/understand/authorization-model.md` — type: concept
- `docs/understand/authorization-people.md` — type: concept
- `docs/understand/authorization.md` — type: concept
- `docs/understand/branches-and-forks.md` — type: concept
- `docs/understand/data-protection.md` — type: concept
- `docs/understand/data-retention-accounts.md` — type: concept
- `docs/understand/data-retention.md` — type: concept
- `docs/understand/domain-layer-folder.md` — type: concept
- `docs/understand/domain-layer.md` — type: concept
- `docs/understand/email-and-rendering.md` — type: concept
- `docs/understand/events-and-logging.md` — type: concept
- `docs/understand/extension-points.md` — type: reference
- `docs/understand/external-services.md` — type: concept
- `docs/understand/i18n.md` — type: concept
- `docs/understand/idempotency.md` — type: concept
- `docs/understand/image-processing.md` — type: concept
- `docs/understand/layers-quick-map.md` — type: concept
- `docs/understand/layers.md` — type: concept
- `docs/understand/mechanisms.md` — type: reference
- `docs/understand/modules-graph.md` — type: concept
- `docs/understand/modules-template.md` — type: concept
- `docs/understand/modules-tiers.md` — type: concept
- `docs/understand/modules.md` — type: concept
- `docs/understand/mongodb-mongoose.md` — type: concept
- `docs/understand/observability-layer.md` — type: concept
- `docs/understand/outbox.md` — type: concept
- `docs/understand/rabbitmq-usage.md` — type: concept
- `docs/understand/rabbitmq.md` — type: concept
- `docs/understand/reading-path.md` — type: concept
- `docs/understand/redis-cache-keys.md` — type: concept
- `docs/understand/redis-cache-refresh.md` — type: concept
- `docs/understand/redis-cache-workers.md` — type: concept
- `docs/understand/redis-cache.md` — type: concept
- `docs/understand/request-flow-errors.md` — type: concept
- `docs/understand/request-flow-strategies.md` — type: concept
- `docs/understand/request-flow.md` — type: concept
- `docs/understand/request-input.md` — type: concept
- `docs/understand/runtime.md` — type: concept
- `docs/understand/scaling.md` — type: concept
- `docs/understand/security-auth.md` — type: concept
- `docs/understand/security-decisions.md` — type: concept
- `docs/understand/security-m2m.md` — type: concept
- `docs/understand/security-rotation.md` — type: concept
- `docs/understand/security-two-factor.md` — type: concept
- `docs/understand/security.md` — type: concept
- `docs/understand/sessions.md` — type: concept
- `docs/understand/shared-rules.md` — type: concept
- `docs/understand/start.md` — type: concept
- `docs/understand/strategic-ddd-barrel.md` — type: concept
- `docs/understand/strategic-ddd-subdomains.md` — type: concept
- `docs/understand/strategic-ddd.md` — type: concept
- `docs/understand/tactical-ddd-money.md` — type: concept
- `docs/understand/tactical-ddd.md` — type: concept
- `docs/understand/tenancy.md` — type: concept
- `docs/understand/tool-map.md` — type: concept
- `docs/understand/tools-explained-core.md` — type: concept
- `docs/understand/tools-explained-observability.md` — type: concept
- `docs/understand/tools-explained.md` — type: concept
- `docs/understand/write-methods-conditional.md` — type: concept
- `docs/understand/write-methods-errors.md` — type: concept
- `docs/understand/write-methods-post.md` — type: concept
- `docs/understand/write-methods.md` — type: concept

---
[[target-repo_INDEX|← target-repo index]]
