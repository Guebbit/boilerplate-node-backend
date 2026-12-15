---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docs/modules/
files: 22
updated: 2026-12-14T14:20:57.127742+00:00
---

# docs/modules/

## Purpose

`docs/modules/` holds the wiki's per-module concept pages. Each page covers one area of the codebase, such as account handling, users, webhooks, or observability. The pages are all typed `concept`. The files were not readable in this environment, so the descriptions below come from file names only.

## Key parts

- **Account and sessions**
  - `account.md` is the top-level account page.
  - `account-oauth.md` and `account-oauth-flow.md` cover OAuth sign-in.
  - `account-two-factor.md` covers two-factor authentication.
  - `account-proof-and-export.md` covers proof and export.
  - `account-sessions.md` is the sessions overview. Its sub-pages are `account-sessions-cookie.md`, `account-sessions-jwt.md` and `account-sessions-step-up.md`.
- **Users**
  - `users.md` is the main users page.
  - `users-siblings-and-erasure.md` covers sibling users and erasure.
- **Access and security**
  - `access.md`, `api-keys.md`, `antibot.md` and `audit-logs.md`.
- **Webhooks**
  - `webhooks.md` is the overview and `webhooks-delivery.md` covers delivery.
- **Other areas**
  - `notes.md`, `locales.md`, `site.md`, `start.md` and `observability.md`.

## How it connects

- It links to `docs/understand/`, `docs/reference/` and `docs/operate/`. These are the sibling documentation areas for explanation, reference material and operations.
- It also links to the repository root.
- The module pages are the per-area entry points. The sibling sections presumably hold the conceptual, reference and operational detail that they point to.

## Where to start

- `start.md`, for orientation, going by its name.
- `account.md`, as the entry to the largest cluster of pages: OAuth, sessions, two-factor and export.

## Connected modules
```mermaid
flowchart LR
    m_docs_modules["docs/modules/"]
    m_docs_operate["docs/operate/<br/>38 files"]
    m_docs_reference["docs/reference/<br/>21 files"]
    m_docs_understand["docs/understand/<br/>65 files"]
    m_docs_modules --- m_docs_operate
    m_docs_modules --- m_docs_reference
    m_docs_modules --- m_docs_understand
    style m_docs_modules stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_docs_operate|docs/operate/]] · [[target-repo_docs_reference|docs/reference/]] · [[target-repo_docs_understand|docs/understand/]]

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
