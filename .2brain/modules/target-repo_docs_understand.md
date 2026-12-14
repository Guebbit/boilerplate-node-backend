---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docs/understand/
files: 58
updated: 2026-12-14T09:36:43.194909+00:00
---

# docs/understand/

## Purpose

`docs/understand/` is the conceptual layer of the documentation. It explains how the boilerplate backend is shaped and why: patterns and structure rather than product details. Pages are mostly `concept` pages. `mechanisms.md` and `extension-points.md` are `reference` pages. There is no code here. The pages describe, and link to, code in `src/`, `shared/` and `scenarios/`.

## Key parts

- **Entry and orientation**: `start.md` is the map and topic index. `reading-path.md` lists the files to read in order. `tool-map.md`, `tools-explained*.md` and `layers-quick-map.md` give quick overviews.
- **Structure**: `architecture.md`, `layers.md`, `modules*.md` (graph, tiers, template), `domain-layer*.md`, `strategic-ddd*.md`, `tactical-ddd*.md` and `branches-and-forks.md`. These cover the two axes the repo is divided on. Modules are the directories that decide where a file lives. Layers are what a file does between request and database.
- **Request handling**: `request-flow*.md`, `request-input.md`, `write-methods*.md`, `api-standards.md`, `idempotency.md` and `runtime.md`.
- **Security and access**: `security*.md`, `authorization*.md`, `data-protection.md`, `data-retention.md` and `tenancy.md`. The `defences/` subfolder has one page per web-attack family. Each page says what the attack is, then how this codebase answers it.
- **Infrastructure and integrations**: `mongodb-mongoose.md`, the `redis-cache*.md` family, `rabbitmq*.md`, `outbox.md`, `external-services.md`, `email-and-rendering.md`, `image-processing.md`, `scaling.md`, `i18n.md`, `analytics.md`, `events-and-logging.md` and `observability-layer.md`.
- **Cross-cutting rules**: `shared-rules.md` explains how rules that are really data are written once for both backends. `mechanisms.md` indexes the "module declares, a collector gathers" pairs. `extension-points.md` lists the unused plug-in points left for forks.

## How it connects

- **`docs/reference/`**: `reading-path.md` and `start.md` point to the Reference. It works in the opposite direction: you look up a folder or file and get a short description and a link.
- **`docs/understand/defences/`**: a subfolder of this module with its own `index.md`. It holds the per-attack pages, and the security pages here link into it.
- **`scripts/audit/`**: some pages cite audit skills there. `api-standards.md` is read by the `scripts/audit/api-*` audits, which report and never change files, and it points to `api-standards.yaml` and the `owasp-asvs` audit. `strategic-ddd-barrel.md` cites the `reachability` audit. `branches-and-forks.md` cites the `ddd-drift` audit.

## Where to start

- `start.md`: the one-screen map and the "where each topic lives" index.
- `reading-path.md`: the first-hour order of files to read, and what to skip.

## Connected modules
```mermaid
flowchart LR
    m_docs_understand["docs/understand/"]
    m_docs_reference["docs/reference/<br/>20 files"]
    m_docs_understand_defences["docs/understand/defences/<br/>20 files"]
    m_scripts_audit["scripts/audit/<br/>30 files"]
    m_docs_understand --- m_docs_reference
    m_docs_understand --- m_docs_understand_defences
    m_docs_understand --- m_scripts_audit
    style m_docs_understand stroke-width:3px
```

[[target-repo_docs_reference|docs/reference/]] · [[target-repo_docs_understand_defences|docs/understand/defences/]] · [[target-repo_scripts_audit|scripts/audit/]]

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
