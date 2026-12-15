---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docs/understand/
files: 65
updated: 2026-12-14T14:21:23.719828+00:00
---

# docs/understand/

## Purpose

`docs/understand/` is the concept layer of the documentation. Its pages explain why the codebase is shaped the way it is: architecture, layers, modules, request flow, security, data and caching, messaging, DDD, and operational concerns such as scaling and observability. It names the concepts and their boundaries. Other doc areas cover how to do tasks and look up specifics. Most pages are `type: concept`. Two, `mechanisms.md` and `extension-points.md`, are `type: reference`.

## Key parts

- **Orientation and structure**: `start.md`, `reading-path.md`, `architecture.md`, `layers.md`, `layers-quick-map.md`, `runtime.md`, `tool-map.md`, and `tools-explained*.md`. These give the big picture, the folder and tier map, and the tool inventory.
- **Modules**: `modules.md`, `modules-tiers.md`, `modules-graph.md`, `modules-template.md`, `shared-rules.md`, `branches-and-forks.md`, `mechanisms.md`, and `extension-points.md`. The repo is divided by domain module. `mechanisms.md` indexes the "module declares, a collector gathers" pairs. `extension-points.md` lists the doors a fork's module can plug into.
- **Domain design**: `domain-layer*.md`, `strategic-ddd*.md`, and `tactical-ddd*.md` (including money).
- **Request handling**: `request-flow*.md`, `request-input.md`, `api-standards.md`, and `write-methods*.md`. They cover the path from route to database, errors, strategies, input, and write operations.
- **Security and access**: `security*.md` (auth, decisions, machine-to-machine, key rotation, two-factor), `authorization*.md`, `sessions.md`, `tenancy.md`, and `data-protection.md`.
- **Data and infrastructure**: `mongodb-mongoose.md`, `redis-cache*.md`, `rabbitmq*.md`, `outbox.md`, `idempotency.md`, `external-services.md`, `image-processing.md`, and `email-and-rendering.md`.
- **Cross-cutting concerns**: `events-and-logging.md`, `observability-layer.md`, `analytics.md`, `i18n.md`, `data-retention*.md`, and `scaling.md`.
- **`defences/`**: a subdirectory with its own pages.

## How it connects

- **`docs/modules/`**: `modules.md`, `modules-graph.md`, and the rest of the modules group explain the module system in the abstract. The per-module pages in `docs/modules/` hold the specifics.
- **`docs/reference/`**: `reading-path.md` points readers there when they arrive from an unfamiliar filename. The reference is the lookup direction, and these pages are the explanation direction.
- **`docs/operate/`**: pages on runtime, scaling, and rotation sit next to the operational guidance there.
- **`docs/understand/defences/`**: a child directory holding more detailed concept pages. Some pages here link into it.
- **`scripts/audit/`**: the pages cite paths like `src/kernel/registry.ts` and use a `doc-paths:ignore` marker in places. This suggests audit scripts check that the paths and links in these pages stay valid, but I did not read those scripts.

## Where to start

- `reading-path.md`: it lists the first nine files to read in the codebase, in order, and says what to skip.
- `architecture.md`: it gives the big blocks and their boundaries. Then read `modules.md`, because modules, not layers, decide where a file lives.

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

[[target-repo_docs_modules|docs/modules/]] · [[target-repo_docs_operate|docs/operate/]] · [[target-repo_docs_reference|docs/reference/]] · [[target-repo_docs_understand_defences|docs/understand/defences/]] · [[target-repo_scripts_audit|scripts/audit/]]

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
