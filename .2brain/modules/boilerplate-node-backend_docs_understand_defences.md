---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: docs/understand/defences/
files: 20
updated: 2026-12-24T23:46:37.211833+00:00
---

# docs/understand/defences/

## Purpose

This module is the "defences" section of the `docs/understand/` documentation. It explains, one security topic at a time, how the project defends against classes of attack and failure. It is conceptual documentation. It contains no code.

## Key parts

- **Entry points**
  - `index.md` introduces the section.
  - `a-to-z.md` is the only `reference`-type page. The rest are `concept` pages.
- **Application-layer defences**
  - `injection.md`
  - `authorization.md`
  - `api-surface.md`
  - `business-logic.md`
  - `client-side.md`
  - `files-and-uploads.md`
  - `ssrf.md`
  - `real-time.md`
  - `data-layer.md`
- **Traffic, abuse and availability**
  - `http-and-caches.md`
  - `automation-and-abuse.md`
  - `denial-of-service.md`
  - `email.md`
- **Platform and process**
  - `infrastructure.md`
  - `runtime.md`
  - `supply-chain.md`
  - `disclosure.md`
  - `human-and-social.md`

## How it connects

The dependency graph links this module to the following. I couldn't open the files, so the exact nature of each link is not confirmed.

- `docs/understand/` is the parent documentation area that this section sits in.
- `docs/operate/` is the sibling operations documentation.
- `k8s/` holds Kubernetes configuration. It is the likely subject of the infrastructure and runtime pages.
- `scripts/audit/` holds audit scripts. They probably relate to the checks these pages describe.
- The repository root is linked as well.

## Where to start

- `index.md` gives the overview and shows how the topics are organised.
- `a-to-z.md` is the reference page. Use it to look up a specific defence quickly. Then open the matching concept page, such as `injection.md` or `authorization.md`, for the reasoning.

## Connected modules
```mermaid
flowchart LR
    m_docs_understand_defences["docs/understand/defences/"]
    m_docs_operate["docs/operate/<br/>34 files"]
    m_docs_understand["docs/understand/<br/>58 files"]
    m_k8s["k8s/<br/>24 files"]
    m_scripts_audit["scripts/audit/<br/>27 files"]
    m_docs_understand_defences --- m_docs_operate
    m_docs_understand_defences --- m_docs_understand
    m_docs_understand_defences --- m_k8s
    m_docs_understand_defences --- m_scripts_audit
    style m_docs_understand_defences stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_docs_operate|docs/operate/]] · [[boilerplate-node-backend_docs_understand|docs/understand/]] · [[boilerplate-node-backend_k8s|k8s/]] · [[boilerplate-node-backend_scripts_audit|scripts/audit/]]

## Files
- `docs/understand/defences/a-to-z.md` — type: reference
- `docs/understand/defences/api-surface.md` — type: concept
- `docs/understand/defences/authorization.md` — type: concept
- `docs/understand/defences/automation-and-abuse.md` — type: concept
- `docs/understand/defences/business-logic.md` — type: concept
- `docs/understand/defences/client-side.md` — type: concept
- `docs/understand/defences/data-layer.md` — type: concept
- `docs/understand/defences/denial-of-service.md` — type: concept
- `docs/understand/defences/disclosure.md` — type: concept
- `docs/understand/defences/email.md` — type: concept
- `docs/understand/defences/files-and-uploads.md` — type: concept
- `docs/understand/defences/http-and-caches.md` — type: concept
- `docs/understand/defences/human-and-social.md` — type: concept
- `docs/understand/defences/index.md` — type: concept
- `docs/understand/defences/infrastructure.md` — type: concept
- `docs/understand/defences/injection.md` — type: concept
- `docs/understand/defences/real-time.md` — type: concept
- `docs/understand/defences/runtime.md` — type: concept
- `docs/understand/defences/ssrf.md` — type: concept
- `docs/understand/defences/supply-chain.md` — type: concept

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
