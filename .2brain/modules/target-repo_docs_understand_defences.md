---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docs/understand/defences/
files: 20
updated: 2026-12-19T04:52:51.588893+00:00
---

# docs/understand/defences/

## Purpose

This is the "Web attacks and defences" section of the docs. It lists the kinds of flaw a website can have and what this codebase does about each one. There is one page per attack family. Each page says what the attack is in theory, then how this boilerplate answers it, with the code and tools named. A row can also say "No surface", "Not this layer" or 🚧 "Coming soon", so gaps are stated openly.

## Key parts

- **`index.md`** is the entry point. It has two diagrams, one of the attack surface (human, browser, transport, application, data and infrastructure) and one of an attack chain (recon, entry, escalation, impact). It also has the table of families with where the repo stands on each, a key for reading a row, and a list of standard references (OWASP, CWE, MITRE and others).
- **`a-to-z.md`** is the lookup reference. It has one row per named attack and links to the family page and section that answers it.
- **Application-layer families**:
  - `injection.md`
  - `authorization.md`
  - `business-logic.md`
  - `files-and-uploads.md`
  - `ssrf.md`
  - `api-surface.md`
  - `email.md`
  - `real-time.md`
- **Browser, transport and cache families**:
  - `client-side.md`
  - `http-and-caches.md`
  - `denial-of-service.md`
  - `automation-and-abuse.md`
- **Data, platform and process families**:
  - `data-layer.md`
  - `infrastructure.md`
  - `supply-chain.md`
  - `runtime.md`
  - `disclosure.md`
  - `human-and-social.md`

## How it connects

- **`docs/understand/`**: This module sits inside it. `index.md` ends with "Read next" links to its sibling pages: `../security.md` (the tools, keys and budgets from the operator's side), `../authorization.md` (how permission rules, sets and roles are designed) and `../data-protection.md`.
- **Repository root and code**: Rows name the file paths of the controls that close each attack. `index.md` warns that nothing enforces those paths structurally, so a moved file should update its row in the same commit.
- **`docs/operate/` and `docs/reference/`**: The dependency graph links them to this module. The page text I read doesn't spell out the relationship, so check the individual family pages for specific links.
- **Paired Vue frontend repo**: Browser-side rows live in that repo's own Web Attack Defences page. `client-side.md` marks the rows that need both halves as **shared**.
- **Within the section**: Each defence is written down once, at the attack it mainly answers. Other pages link to it with "Same answer as …".

## Where to start

- **`index.md`**: Read it first. It explains how to read a row and how the families fit together, and its table links to every family page.
- **`a-to-z.md`**: Use it when you have an attack name and want to know whether it is handled and where.

## Connected modules
```mermaid
flowchart LR
    m_docs_understand_defences["docs/understand/defences/"]
    m_docs_operate["docs/operate/<br/>34 files"]
    m_docs_reference["docs/reference/<br/>20 files"]
    m_docs_understand["docs/understand/<br/>58 files"]
    m_docs_understand_defences --- m_docs_operate
    m_docs_understand_defences --- m_docs_reference
    m_docs_understand_defences --- m_docs_understand
    style m_docs_understand_defences stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_docs_operate|docs/operate/]] · [[target-repo_docs_reference|docs/reference/]] · [[target-repo_docs_understand|docs/understand/]]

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
