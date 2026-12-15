---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docs/understand/defences/
files: 21
updated: 2026-12-14T14:21:37.823298+00:00
---

# docs/understand/defences/

## Purpose

This directory is the codebase's attack-and-defence catalogue. It has one page per family of web attacks. Each page explains the attack in general terms, then says how this boilerplate answers it. The answer is a named control and file, or an explicit "no surface", "not this layer", or "coming soon" marker. It is documentation only, with no code. Use it as a checklist when threat-modelling a feature, or as a lookup when you have an attack name.

## Key parts

- **`index.md`**: the entry point. It has the five-layer attack-surface diagram (human, browser, transport, application, data and infra), a recon → entry → escalation → impact chain diagram, and a table of every family with where the repo stands. It also explains how to read a row's status markers and lists external references (OWASP, CWE, CAPEC).
- **`a-to-z.md`**: the only `reference` page. It is an alphabetical table mapping each individual attack to the family page and section that answers it.
- **Application-layer families**:
  - `injection.md`
  - `authentication.md`
  - `authorization.md`
  - `business-logic.md`
  - `files-and-uploads.md`
  - `ssrf.md`
  - `api-surface.md`
  - `email.md`
- **Browser, transport and edge families**:
  - `client-side.md`
  - `http-and-caches.md`
  - `denial-of-service.md`
  - `real-time.md`
  - `automation-and-abuse.md`
- **Data, platform and process families**:
  - `data-layer.md`
  - `infrastructure.md`
  - `runtime.md`
  - `supply-chain.md`
  - `disclosure.md`
  - `human-and-social.md`

The section follows one rule: a defence is written down once, at the attack it primarily answers. Other attacks that the same control closes link to that page with "Same answer as …".

## How it connects

- **`docs/understand/`**: this is a subsection of the wider "understand" docs. Pages here link to sibling topic pages for the full explanation of a mechanism, such as `security.md`, `authorization.md`, `scaling.md`, `data-protection.md`, `idempotency.md`, `sessions.md` and `request-flow.md`. They do not restate those explanations.
- **`src/`**: the pages cite concrete source locations as evidence for each control. Examples are `src/main.ts`, `src/kernel/staff-read.ts`, `src/infrastructure/security/hash-token.ts`, and files under `src/modules/account/`. The `infrastructure.md` page also names config files such as `infrastructure/config/define.ts` and `app/security.ts`.
- **`src/infrastructure/adapters/`**: several pages point at adapters as the implementation of specific defences. The adapters referenced are `ssrf-guard.ts`, `pinned-https.ts`, `log-scrub.ts`, `image-signatures.ts`, `image.ts`, `filesystem.ts`, `queue.ts`, `mailer.ts` and `logger.ts`. These cover SSRF, image and file handling, log scrubbing, mail and queues.

## Where to start

- **`index.md`**: read it first for the mental model (the layer and chain diagrams), the family table, and how to interpret each row's status marker.
- **`a-to-z.md`**: use it when you have a specific attack name and want the page that covers it. For a feature review, go to the matching family page, for example `authorization.md` or `files-and-uploads.md`.

## Connected modules
```mermaid
flowchart LR
    m_docs_understand_defences["docs/understand/defences/"]
    m_docs_understand["docs/understand/<br/>65 files"]
    m_src["src/<br/>64 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_docs_understand_defences --- m_docs_understand
    m_docs_understand_defences --- m_src
    m_docs_understand_defences --- m_src_infrastructure_adapters
    style m_docs_understand_defences stroke-width:3px
```

[[target-repo_docs_understand|docs/understand/]] · [[target-repo_src|src/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]]

## Files
- `docs/understand/defences/a-to-z.md` — type: reference
- `docs/understand/defences/api-surface.md` — type: concept
- `docs/understand/defences/authentication.md` — type: concept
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
