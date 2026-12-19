---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docs/understand/
files: 58
updated: 2026-12-19T04:52:37.157730+00:00
---

# docs/understand/

## Purpose

`docs/understand/` is the conceptual documentation for the codebase. Its pages explain how the system is structured and why. They cover architecture and layers, how a request flows through the system, and the supporting infrastructure and cross-cutting concerns. Most pages are concept pages. `extension-points.md` and `mechanisms.md` are reference pages.

## Key parts

- **Architecture and structure**: `architecture.md`, `layers.md`, `layers-quick-map.md`, `runtime.md`, `scaling.md`. The `modules*.md` pages (`modules.md`, `modules-graph.md`, `modules-tiers.md`, `modules-template.md`) describe how the code is split into modules.
- **Domain layer**: `domain-layer.md` and `domain-layer-folder.md`.
- **Request handling**: `request-flow.md`, `request-flow-strategies.md`, `request-flow-errors.md`, `request-input.md`, `api-standards.md`, `idempotency.md`.
- **Security and data governance**: `authorization.md`, `authorization-model.md`, `data-protection.md`, `data-retention.md`. The `defences/` subdirectory is a separate module.
- **Data stores and messaging**: `mongodb-mongoose.md`, the Redis cache pages (`redis-cache.md`, `redis-cache-keys.md`, `redis-cache-refresh.md`, `redis-cache-workers.md`), `rabbitmq.md`, `rabbitmq-usage.md`, `outbox.md`, `branches-and-forks.md`.
- **Cross-cutting concerns**: `observability-layer.md`, `events-and-logging.md`, `analytics.md`, `i18n.md`, `email-and-rendering.md`, `image-processing.md`, `external-services.md`.
- **Reference pages**: `extension-points.md` and `mechanisms.md`.
- **Navigation**: `reading-path.md` gives a suggested order for reading the pages.

About 18 further pages in the directory are not listed here.

## How it connects

- **`docs/understand/defences/`**: a subdirectory of this module that holds more detailed pages. The security-related concept pages here sit alongside it.
- **`docs/operate/`** and **`docs/reference/`**: sibling documentation sets linked in the dependency graph. These pages explain the concepts, `operate/` covers running the system, and `reference/` holds reference material.
- **Repository root (`/`)**: the module is linked to the root in the dependency graph. The pages describe the codebase that lives there.

## Where to start

- `reading-path.md`: the suggested order for working through the pages.
- `architecture.md`, then `layers-quick-map.md`: a high-level overview of the system and a quick map of its layers.

## Connected modules
```mermaid
flowchart LR
    m_docs_understand["docs/understand/"]
    m_docs_operate["docs/operate/<br/>34 files"]
    m_docs_reference["docs/reference/<br/>20 files"]
    m_docs_understand_defences["docs/understand/defences/<br/>20 files"]
    m_docs_understand --- m_docs_operate
    m_docs_understand --- m_docs_reference
    m_docs_understand --- m_docs_understand_defences
    style m_docs_understand stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_docs_operate|docs/operate/]] · [[target-repo_docs_reference|docs/reference/]] · [[target-repo_docs_understand_defences|docs/understand/defences/]]

## Files
- `docs/understand/analytics.md` — type: concept
- `docs/understand/api-standards.md` — type: concept
- `docs/understand/architecture.md` — type: concept
- `docs/understand/authorization-model.md` — type: concept
- `docs/understand/authorization.md` — type: concept
- `docs/understand/branches-and-forks.md` — type: concept
- `docs/understand/data-protection.md` — type: concept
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
- `docs/understand/security-decisions.md` — type: concept
- `docs/understand/security-rotation.md` — type: concept
- `docs/understand/security.md` — type: concept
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
- `docs/understand/tools-explained.md` — type: concept
- `docs/understand/write-methods-conditional.md` — type: concept
- `docs/understand/write-methods-errors.md` — type: concept
- `docs/understand/write-methods-post.md` — type: concept
- `docs/understand/write-methods.md` — type: concept

---
[[target-repo_INDEX|← target-repo index]]
