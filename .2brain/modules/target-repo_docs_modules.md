---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docs/modules/
files: 22
updated: 2026-12-19T06:40:50.022122+00:00
---

# docs/modules/

## Purpose

This directory holds the per-domain pages of the wiki. Each page covers one backend module end to end: what it owns, what it depends on, and the decisions behind it. It is the vertical cut through the codebase. The rest of the site is the horizontal cut, where a horizontal page owns a mechanism and a module page owns a decision. Deleting a module folder under `src/modules/` should remove exactly one page here.

## Key parts

- **`start.md`** is the index. It has a generated dependency diagram and table, and a generated list of every module grouped by tier. `npm run regenerate` rebuilds both from the import graph and each module's `module.yaml`. It also holds hand-written notes on couplings the import graph can't see, on how backend modules map to frontend ones, and on what a module may mount.
- **Identity and access.**
  - `access.md` covers the headless tenant and membership model that role checks read.
  - `account.md` covers signup, login, sessions, two-factor, OAuth and the account lifecycle.
  - `users.md` covers admin-side user management and the user record.
  - `api-keys.md` covers long-lived programmatic credentials that use the same permission model as sessions.
- **Deeper pages for `account`.**
  - OAuth: `account-oauth.md` and `account-oauth-flow.md`.
  - Sessions: `account-sessions.md`, `account-sessions-cookie.md`, `account-sessions-jwt.md` and `account-sessions-step-up.md`.
  - `account-two-factor.md`.
  - `account-proof-and-export.md`, which covers proving an email address, scheduled deletion and data export.
- **`users-siblings-and-erasure.md`** covers what other modules may call on `users`, and the difference between a soft delete and an erasure.
- **Platform and edge modules.**
  - `antibot.md` covers the human-challenge port.
  - `locales.md` covers language discovery and the message dictionary.
  - `site.md` covers the operator identity that `GET /config` publishes.
- **Audit and monitoring.**
  - `audit-logs.md` covers the audit trail and its read endpoint.
  - `observability.md` covers health, metrics, the platform operator's audit read and the SSE stream.
- **Delivery and template.**
  - `webhooks.md` and `webhooks-delivery.md` cover outbound event delivery, with delivery, retries and switches on the second page.
  - `notes.md` covers the module to copy when starting a new domain.

## How it connects

- **`docs/understand/`**: Pages link here for general mechanisms and rules. Examples are the module rules, Strategic DDD, data retention, and events and logging. Module pages keep only the module's own decisions and link back for the general explanation.
- **`docs/understand/defences/`**: Security-facing pages link here. These are mostly `account` and its sub-pages, `users`, `api-keys`, `antibot`, `webhooks` and `observability`. They cite defence pages such as authentication, SSRF, crypto and secrets, and automation and abuse.
- **`docs/operate/`**: Operational pages link here from `account`, `observability`, `users` and the other modules that have runbooks. Examples are the locked-out account page, the backup and restore page, key rotation, Prometheus, Loki and Winston.
- **`docs/reference/`**: Pages link here for lookups. `start.md` points to the Endpoints and Modules (files) tables, and other module pages link to the package dependencies, responses, ops and observability references.
- **Repository root**: `start.md` refers to code and tooling at the root. These include `src/modules/<name>/`, each module's `module.yaml` and `module.ts`, `app/routes.ts`, and the `npm run regenerate` and `check:contracts` scripts. Those scripts keep the generated parts of `start.md` in sync.

## Where to start

- **`start.md`**: Read it first for the module map, the tier list, and the warning about couplings that don't show up as imports.
- **`account.md`**: Read it next as the largest module page. It shows the page format (an "At a glance" box with Owns and Depends on) and links out to the deeper session, OAuth and two-factor pages.

## Connected modules
```mermaid
flowchart LR
    m_docs_modules["docs/modules/"]
    m_docs_operate["docs/operate/<br/>38 files"]
    m_docs_reference["docs/reference/<br/>21 files"]
    m_docs_understand["docs/understand/<br/>65 files"]
    m_docs_understand_defences["docs/understand/defences/<br/>21 files"]
    m_docs_modules --- m_docs_operate
    m_docs_modules --- m_docs_reference
    m_docs_modules --- m_docs_understand
    m_docs_modules --- m_docs_understand_defences
    style m_docs_modules stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_docs_operate|docs/operate/]] · [[target-repo_docs_reference|docs/reference/]] · [[target-repo_docs_understand|docs/understand/]] · [[target-repo_docs_understand_defences|docs/understand/defences/]]

## Files
- `docs/modules/access.md` — type: concept
- `docs/modules/account-oauth-flow.md` — type: concept
- `docs/modules/account-oauth.md` — type: concept
- `docs/modules/account-proof-and-export.md` — type: concept
- `docs/modules/account-sessions-cookie.md` — type: concept
- `docs/modules/account-sessions-jwt.md` — type: concept
- `docs/modules/account-sessions-step-up.md` — type: concept
- `docs/modules/account-sessions.md` — type: concept
- `docs/modules/account-two-factor.md` — type: concept
- `docs/modules/account.md` — type: concept
- `docs/modules/antibot.md` — type: concept
- `docs/modules/api-keys.md` — type: concept
- `docs/modules/audit-logs.md` — type: concept
- `docs/modules/locales.md` — type: concept
- `docs/modules/notes.md` — type: concept
- `docs/modules/observability.md` — type: concept
- `docs/modules/site.md` — type: concept
- `docs/modules/start.md` — type: concept
- `docs/modules/users-siblings-and-erasure.md` — type: concept
- `docs/modules/users.md` — type: concept
- `docs/modules/webhooks-delivery.md` — type: concept
- `docs/modules/webhooks.md` — type: concept

---
[[target-repo_INDEX|← target-repo index]]
