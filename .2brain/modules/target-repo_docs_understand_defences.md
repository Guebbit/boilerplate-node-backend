---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docs/understand/defences/
files: 21
updated: 2026-12-19T06:41:29.522019+00:00
---

# docs/understand/defences/

## Purpose

This module is the repository's attack-and-defence catalogue. It has one page per family of web attack. Each page first explains the attack in general terms, independent of this codebase. It then says how this boilerplate answers it, naming the code and tools. A row that says "no surface" gives the reason, and a row with nothing behind it yet is marked "coming soon". Use it as a checklist when threat-modelling a feature, or as a lookup when you have an attack name.

## Key parts

- **`index.md`**: the entry point. It has two diagrams, one of the five layers an attacker crosses (human, browser, transport, application, data and infrastructure) and one of how attacks chain (recon, entry, escalation, impact). It also has a table of every family with a one-line statement of where the repo stands.
- **`a-to-z.md`**: a reference table mapping each individual attack to the page and section that answers it. It is the lookup route.
- **Application-layer families**:
  - `injection.md`
  - `authentication.md`
  - `authorization.md`
  - `business-logic.md`
  - `files-and-uploads.md`
  - `ssrf.md`
  - `api-surface.md`
  - `email.md`
- **Browser, transport and cache families**:
  - `client-side.md`
  - `http-and-caches.md`
  - `real-time.md`
- **Data, platform and process families**:
  - `data-layer.md`
  - `infrastructure.md`
  - `runtime.md`
  - `supply-chain.md`
- **Availability and abuse families**:
  - `denial-of-service.md`
  - `automation-and-abuse.md`
- **Exposure and people families**:
  - `disclosure.md`
  - `human-and-social.md`

## How it connects

- **`docs/modules/`**: pages point to the module docs where a defence is implemented. Examples are `account.md` (password hashing), `account-sessions.md`, `account-two-factor.md`, `webhooks.md` and `access.md`.
- **`docs/operate/`**: pages link here for the defences that belong to the deployment, not the code. Examples are TLS termination, network segmentation and egress filtering in `deployment-hardening.md`, plus `backups.md`, `backup-server.md`, `first-deploy.md`, `hosting.md`, `garage.md` and `configuration.md`.
- **`docs/reference/`**: `supply-chain.md` links to `package-dependencies.md`.
- **`docs/understand/` (parent)**: pages cross-reference sibling concept docs for the underlying design. Examples are `security.md`, `security-auth.md`, `request-flow.md`, `data-protection.md`, `sessions.md`, `idempotency.md`, `scaling.md` and `mongodb-mongoose.md`.
- **Repository root and `docs/build/`**: some pages also link into `docs/build/`, such as `dependency-vetting.md` and `contract-fragmentation.md`. I did not check how this module relates to the repository root.

## Where to start

- **`index.md`**: it gives the layer and chain model and a table showing which family covers what and how far the repo has got.
- **`a-to-z.md`**: use it when you already have an attack name and want the page and section that answers it.

## Connected modules
```mermaid
flowchart LR
    m_docs_understand_defences["docs/understand/defences/"]
    m_docs_modules["docs/modules/<br/>22 files"]
    m_docs_operate["docs/operate/<br/>38 files"]
    m_docs_reference["docs/reference/<br/>21 files"]
    m_docs_understand["docs/understand/<br/>65 files"]
    m_docs_understand_defences --- m_docs_modules
    m_docs_understand_defences --- m_docs_operate
    m_docs_understand_defences --- m_docs_reference
    m_docs_understand_defences --- m_docs_understand
    style m_docs_understand_defences stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_docs_modules|docs/modules/]] · [[target-repo_docs_operate|docs/operate/]] · [[target-repo_docs_reference|docs/reference/]] · [[target-repo_docs_understand|docs/understand/]]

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
