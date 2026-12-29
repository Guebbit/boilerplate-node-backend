---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/surfaces/
files: 6
updated: 2026-12-29T05:33:30.995951+00:00
---

# src/infrastructure/surfaces/

## Purpose

`src/infrastructure/surfaces/` holds the shared Express controller factories that feature modules use for their REST endpoints. Each module keeps a thin controller file that calls one of these factories and supplies only what differs per entity (schema, query, i18n keys, and so on). The shared request pipeline and the HTTP-semantics decisions therefore live in one place.

## Key parts

- **Read endpoints**
  - `create-list-controller.ts` builds a paged-list handler. It reads the query input, validates it against a schema, runs the module's query, sends the result, and logs and answers 500 on failure.
  - `create-search-controller.ts` serves modules that expose both `GET /x` and `POST /x/search` behind one controller. It reads input from the `search` surface, merges in module-specific overlays, validates, runs the search, and responds. It is a sibling of the list controller and stays separate because a search reads the body first.
  - `create-item-controller.ts` handles read-one requests. It answers 404 with a module-specific i18n key when the entity is missing or the id is malformed, so a malformed id behaves like an unknown one. Otherwise it serializes the row with an ETag.
- **Write endpoints**
  - `create-update-controller.ts` builds the PUT (replace) and PATCH (merge) controllers on one pipeline: resolve id, decode, validate, update, respond. PUT fills omitted clearable fields with `null` and can null out stored map keys the body left out. PATCH validates against the patch schema and passes the body through.
- **Delete and restore lifecycle**
  - `create-delete-controller.ts` handles the `DELETE /x/:id` (soft) and `DELETE /x/:id/hard` pair.
  - `create-restore-controller.ts` handles `POST /x/:id/restore`. Restore is a separate verb so that DELETE stays safe to repeat (RFC 9110 §9.2.2).

## How it connects

- **`src/modules/notes/controllers/`** is a module whose controllers are wired to these factories. Per the factory descriptions, each feature module's controller files make a single call to the matching factory.
- **`src/infrastructure/http/`** and **`src/infrastructure/i18n/`** are sibling infrastructure modules in the dependency graph. The factories produce HTTP responses (ETags, 404 and 500 answers) and take module-specific i18n keys for not-found messages. The exact imports are not shown in the evidence.
- **`scripts/docs/`** and **`src/`** are also linked in the graph. The nature of those links isn't described in the source material.

## Where to start

- `create-search-controller.ts` shows the full list-and-search pipeline that the other factories follow.
- `create-delete-controller.ts` together with `create-restore-controller.ts` shows the soft-delete, hard-delete and restore lifecycle and why it is split across verbs.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_surfaces["src/infrastructure/surfaces/"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_src["src/<br/>10 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_i18n["src/infrastructure/i18n/<br/>8 files"]
    m_src_modules_notes_controllers["src/modules/notes/controllers/<br/>7 files"]
    m_src_infrastructure_surfaces --- m_scripts_docs
    m_src_infrastructure_surfaces --- m_src
    m_src_infrastructure_surfaces --- m_src_infrastructure_http
    m_src_infrastructure_surfaces --- m_src_infrastructure_i18n
    m_src_infrastructure_surfaces --- m_src_modules_notes_controllers
    style m_src_infrastructure_surfaces stroke-width:3px
```

[[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_i18n|src/infrastructure/i18n/]] · [[boilerplate-node-backend_src_modules_notes_controllers|src/modules/notes/controllers/]]

## Files
- `src/infrastructure/surfaces/create-delete-controller.ts` — Provides `createDeleteController`, a factory for the shared soft/hard delete handler used by every module that exposes a `DELETE /x/:id` and `DELETE /x/:id/hard` pair. Each module keeps its own `delete-<entity>.ts` controller file that makes one call to this factory, supplying only what differs per entity.
- `src/infrastructure/surfaces/create-item-controller.ts` — Provides a shared factory for "read-one" Express controllers. It fetches an entity by path id, answers 404 with a module-specific i18n key when nothing is found or the id is malformed, and serializes the row with an ETag otherwise. It exists so the decision that "a malformed id answers as an unknown one" has a single place in the codebase.
- `src/infrastructure/surfaces/create-list-controller.ts` — Provides `createListController`, a factory that builds the Express handler for a paged-list endpoint. The flow is fixed: read the query input, validate it against a schema, run the module's query, send the result, and log and 500 on failure. It is a sibling of `createSearchController`. It stays separate because a search reads the body first, while a list has no body to read.
- `src/infrastructure/surfaces/create-restore-controller.ts` — Provides a factory for the `POST /x/:id/restore` endpoint shared by every module whose `DELETE /x/:id` soft-deletes. Restore is a separate verb because DELETE must be safe to repeat (RFC 9110 §9.2.2), so a retried DELETE can never bring a record back.
- `src/infrastructure/surfaces/create-search-controller.ts` — Provides the shared controller shape for every list-and-search module, where each module exposes `GET /x` and `POST /x/search` behind one controller. The pipeline is: read input from the `search` surface, merge in module-specific overlays, validate against the module's schema, run the search, send a success response, and catch failures. Only the extra query fields and the search itself differ per module.
- `src/infrastructure/surfaces/create-update-controller.ts` — Builds the shared update controllers for resources that accept both PUT (replace) and PATCH (merge). Both verbs run one pipeline (resolve id, decode, validate, update, respond). Only the front of it differs by verb. PUT fills omitted clearable fields with `null` and can null out stored map keys the body left out. PATCH validates against the patch schema and passes the body through.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
