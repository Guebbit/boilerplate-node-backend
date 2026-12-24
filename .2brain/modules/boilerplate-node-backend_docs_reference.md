---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: docs/reference/
files: 20
updated: 2026-12-24T23:46:20.219756+00:00
---

# docs/reference/

## Purpose

`docs/reference/` is the lookup section of the wiki. It is a map and doesn't explain theory. It covers what lives in each folder of the repository, plus the lookups that API readers and operators keep open: endpoints, errors, field limits, scripts, dependencies and terms. Pages link out to the understand and build sections for the "why" instead of repeating it.

## Key parts

- **Entry point:** `start.md` introduces the section.
- **HTTP/API conventions:**
  - `endpoints.md` is the one concept page. It explains why each domain's HTTP surface is shaped the way it is.
  - `responses.md` covers success responses, which are unwrapped.
  - `errors.md` covers errors, which are RFC 9457 `application/problem+json`.
  - `sorting.md` covers the `sort` parameter grammar.
  - `field-limits.md` covers the `maxLength` rules enforced by Spectral.
  - `config.md` covers the public `GET /config` boot answer.
- **Contracts and vocabulary:**
  - `contracts.md` covers the bundled `openapi.yaml` and `asyncapi.yaml`, which are the source of truth.
  - `permission-vocabulary.md` covers the generated permission lists.
  - `glossary.md` defines terms per module, because the same word can mean different things in different modules.
- **Source-tree maps:**
  - `src-app.md` covers the entry files, the kernel and the types.
  - `src-infrastructure.md` covers the bottom substrate tier.
  - `src-modules.md` explains the shared module file shapes and which module carries which.
  - `tests.md` covers the tests, split between module-owned and system-wide.
- **Tooling and repo files:**
  - `root.md` covers the files at the repository root.
  - `scripts.md` covers `scripts/` and the git hooks.
  - `data.md` covers `scripts/db/`, where `db:sync` owns schema and `scenario:apply` owns data.
  - `package-scripts.md` groups the `package.json` scripts by job.
  - `package-dependencies.md` groups the `package.json` dependencies by purpose.
  - `ops.md` covers images, the compose stack, observability, CI and templates.

## How it connects

- **`docs/understand/`:** Reference pages point to it for concepts. `src-app.md` tells readers to start with its Architecture page, and the four-tier dependency rule it describes (`infrastructure` → `kernel` → `modules` → `app`) is enforced by `eslint.config.ts`. `src-modules.md` links to its Modules, Layers and Strategic DDD pages. `package-scripts.md` links often to its Runtime and RabbitMQ pages.
- **`docs/operate/`:** Operational lookups link to its runbooks. `ops.md` links to Prometheus and Backups. `src-infrastructure.md` links to Winston, Health checks and Configuration. `package-scripts.md` links to Deploy and rollback, Key rotation, Deployment hardening and the Dependency drill.
- **Other docs:** Pages also link to the `build` section, for example Regenerating After a Change and the module lifecycle.

## Where to start

- `start.md` gives the section's scope and how it relates to the other sections.
- `src-app.md` is the best first map of the code. It lays out the source tiers and links to Architecture.
- For API work, read `endpoints.md` and then `errors.md`.

## Connected modules
```mermaid
flowchart LR
    m_docs_reference["docs/reference/"]
    m_docs_operate["docs/operate/<br/>34 files"]
    m_docs_understand["docs/understand/<br/>58 files"]
    m_docs_reference --- m_docs_operate
    m_docs_reference --- m_docs_understand
    style m_docs_reference stroke-width:3px
```

[[boilerplate-node-backend_docs_operate|docs/operate/]] · [[boilerplate-node-backend_docs_understand|docs/understand/]]

## Files
- `docs/reference/config.md` — type: reference
- `docs/reference/contracts.md` — type: reference
- `docs/reference/data.md` — type: reference
- `docs/reference/endpoints.md` — type: concept
- `docs/reference/errors.md` — type: reference
- `docs/reference/field-limits.md` — type: reference
- `docs/reference/glossary.md` — type: reference
- `docs/reference/ops.md` — type: reference
- `docs/reference/package-dependencies.md` — type: reference
- `docs/reference/package-scripts.md` — type: reference
- `docs/reference/permission-vocabulary.md` — type: reference
- `docs/reference/responses.md` — type: reference
- `docs/reference/root.md` — type: reference
- `docs/reference/scripts.md` — type: reference
- `docs/reference/sorting.md` — type: reference
- `docs/reference/src-app.md` — type: reference
- `docs/reference/src-infrastructure.md` — type: reference
- `docs/reference/src-modules.md` — type: reference
- `docs/reference/start.md` — type: reference
- `docs/reference/tests.md` — type: reference

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
