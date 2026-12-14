---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docs/understand/defences/
files: 20
updated: 2026-12-14T09:36:52.399587+00:00
---

# docs/understand/defences/

## Purpose

This module is the "defences" section of the understand docs. It holds conceptual pages that explain how the system is protected against different classes of security threat. An index page frames the section, and an A–Z reference gives a lookup view.

## Key parts

- **Entry points**
  - `index.md` introduces the section.
  - `a-to-z.md` is the one `reference` page, an alphabetical lookup. The other pages are `concept` pages.
- **Application-layer defences**
  - `injection.md`
  - `api-surface.md`
  - `authorization.md`
  - `business-logic.md`
  - `client-side.md`
  - `data-layer.md`
  - `files-and-uploads.md`
  - `ssrf.md`
  - `http-and-caches.md`
  - `email.md`
  - `real-time.md`
- **Abuse and availability**
  - `automation-and-abuse.md`
  - `denial-of-service.md`
- **Platform and operations**
  - `infrastructure.md`
  - `runtime.md`
  - `supply-chain.md`
- **Information and people**
  - `disclosure.md`
  - `human-and-social.md`

## How it connects

- It sits inside `docs/understand/`, the parent section of conceptual documentation, and shares that section's page types (`concept`, `reference`).
- The dependency graph also links it to `k8s/`. The infrastructure and runtime pages are the likely place where deployment-level protections are discussed. I couldn't open the pages, so I can't confirm which files in `k8s/` they refer to.

## Where to start

- `index.md`, for how the defence topics are organised.
- `a-to-z.md`, to find a specific defence quickly. After that, open the concept page for the threat area you care about.

## Connected modules
```mermaid
flowchart LR
    m_docs_understand_defences["docs/understand/defences/"]
    m_docs_understand["docs/understand/<br/>58 files"]
    m_k8s["k8s/<br/>23 files"]
    m_docs_understand_defences --- m_docs_understand
    m_docs_understand_defences --- m_k8s
    style m_docs_understand_defences stroke-width:3px
```

[[target-repo_docs_understand|docs/understand/]] · [[target-repo_k8s|k8s/]]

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
[[target-repo_INDEX|← target-repo index]]
