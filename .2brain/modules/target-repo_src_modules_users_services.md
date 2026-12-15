---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/modules/users/services/
files: 21
updated: 2026-12-14T14:25:44.889735+00:00
---

# src/modules/users/services/

## Purpose

This directory is the service layer of the users module. It covers admin CRUD and search over the `User` document, and the user-record operations that sibling modules need. The latter include owner profile edits, owner-scheduled deletion, the inactivity reaper's reads, and the account export and erasure steps. Most services return a result envelope (`ResponseSuccess`/`ResponseReject`) instead of throwing, and each state change (activate, role, delete) refuses a repeat with 409.

## Key parts

- **Public surface**
  - `index.ts` gathers the per-flow functions into one `userService` object.
  - `own-account.ts` and `lookups.ts` are the narrow doors for the `account` module and the jobs. `own-account.ts` carries owner edits, owner-scheduled deletion, and the reaper's deletes. `lookups.ts` carries named read-only lookups.
  - `credentials.ts` is the write side. It holds single-purpose mutations on a loaded document: password, email, inactivity warning and 2FA persistence.
  - `signup.ts` holds thin, narrowly typed wrappers over `userRepository` for each signup flow, so a flow can't set fields it shouldn't.
- **Admin flows**
  - `read.ts` handles search, single lookups, staff-contact resolution, and mapping documents to `User`/`UserListItem`.
  - `create.ts` creates users without email confirmation. The owner gets a link to set their own password.
  - `update.ts` assigns changed fields, saves in a transaction, then runs the follow-ups (avatar cleanup, outbox announcement, image enqueue) and writes an audit row.
  - `activation.ts` switches accounts on and off. Deactivation ends every session.
  - `role.ts` is the only way an existing account gets or loses a staff role. `role-refusal.ts` turns a refused grant into the HTTP answer for it and for `create.ts`.
  - `remove.ts` does soft delete, restore, and hard delete. Hard delete runs the personal-data erasers in a transaction and enqueues an outbox event.
- **Shared guards and shaping**
  - `cleared-account.ts` is the common opening step for staff actions: load, 404 if missing, 403 if the caller may not manage a staff account.
  - `actions.ts` builds the per-caller `User.actions` flags from held rules, staff protection and account state.
  - `audit-changes.ts` builds the field-level audit diff. It decides which fields are stored by value and which only by name, because the audit collection is never scrubbed.
  - `image.ts` enqueues the image digest job after commit.
- **Jobs and data rights**
  - `reaper.ts` supplies the inactivity reaper's stage reads and its minimise stage, filtered to customers only.
  - `reencrypt.ts` moves encrypted fields (phone, 2FA secrets) to the newest key, for the ops `reencrypt` script.
  - `export-profile.ts`, `sign-in-methods.ts` and `personal-data-subject.ts` supply the export's `profile` and `signInMethods` sections and the shared erasure/export subject.

## How it connects

- **`access`**: `actions.ts` and `cleared-account.ts` use its staff-account protection (`mayChangeAccount`). `role.ts` instead judges authorization by the `assign:Role` grant.
- **`account` and `account/services`**: `account` owns the self-service flows (authenticate, register, verify, 2FA, erase). It reaches users through `own-account.ts`, `lookups.ts`, `credentials.ts` and `signup.ts`, exposed as `accountUserService` in the users module's `friends/account.ts`. `reencrypt.ts` takes the 2FA key ring from `account`. Self-service signup is `accountService.signup`, not `create.ts`.
- **`infrastructure` (adapters, http)**: the services depend on it for the persistence, queue, outbox and HTTP response plumbing behind their envelopes and enqueue steps.
- **`api-keys`**: it appears in the dependency graph, but the provided descriptions don't say how it is used here.
- **`users` (parent)**: the services sit over `userRepository` and the `User` contract shapes.

## Where to start

- `index.ts`: shows every flow in the layer, and which flows belong to `account` instead.
- `read.ts`, then `update.ts`: the main admin read path and write path. They show the `actions` mapping, the result envelope, the transaction, and the audit pattern the other services follow.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_users_services["src/modules/users/services/"]
    m_src["src/<br/>64 files"]
    m_src_infrastructure["src/infrastructure/<br/>94 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_modules_access["src/modules/access/<br/>21 files"]
    m_src_modules_account["src/modules/account/<br/>182 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>36 files"]
    m_src_modules_api_keys["src/modules/api-keys/<br/>34 files"]
    m_src_modules_users["src/modules/users/<br/>72 files"]
    m_src_modules_users_services --- m_src
    m_src_modules_users_services --- m_src_infrastructure
    m_src_modules_users_services --- m_src_infrastructure_adapters
    m_src_modules_users_services --- m_src_infrastructure_http
    m_src_modules_users_services --- m_src_modules_access
    m_src_modules_users_services --- m_src_modules_account
    m_src_modules_users_services --- m_src_modules_account_services
    m_src_modules_users_services --- m_src_modules_api_keys
    m_src_modules_users_services --- m_src_modules_users
    style m_src_modules_users_services stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_src|src/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_modules_access|src/modules/access/]] · [[target-repo_src_modules_account|src/modules/account/]] · [[target-repo_src_modules_account_services|src/modules/account/services/]] · [[target-repo_src_modules_api-keys|src/modules/api-keys/]] · [[target-repo_src_modules_users|src/modules/users/]]

## Files
- `src/modules/users/services/actions.ts` — Builds the `User.actions` block: a set of boolean flags saying what one caller may do to one account. Flags combine the caller's held rules, the protection of staff accounts (`mayChangeAccount` from `access`), and the account's own state (deleted, active, scheduled purge). Clients can therefore avoid offering moves the server would refuse. The presenter only maps the finished block.
- `src/modules/users/services/activation.ts` — Implements switching a user account on or off via `activate` and `deactivate`. Deactivation is currently a ban: it ends every session in the same save (otherwise old tokens would work again after reactivation) and announces `user.deactivated`. Each function refuses a repeat call with 409 instead of reporting success twice.
- `src/modules/users/services/audit-changes.ts` — Builds the field-level diff that an account edit stores in its audit row. It serves both the admin edit and the owner's own profile edit. It also fixes which fields are recorded by value and which only by name. The audit collection is append-only and never scrubbed on erasure, so this is a privacy decision.
- `src/modules/users/services/cleared-account.ts` — Provides the shared opening step for every staff action on a user account: load the account, return 404 if it doesn't exist, and return 403 if the caller may not manage a staff account. It lives in one place so that the check can't drift between copies, since a drifted copy would be a privilege bug.
- `src/modules/users/services/create.ts` — Admin-side user creation. It creates a user with no email-confirmation step, optionally grants a tenant role, and records audit and analytics. The account starts with a random password that nobody is told. The owner is emailed a link to set their own password. The self-service signup path is `accountService.signup`, not this file.
- `src/modules/users/services/credentials.ts` — The write side of the "account" end of the users shared kernel. It holds narrow, single-purpose mutations on a loaded `UserDocument`: password, email change and verification, inactivity warning, and two-factor persistence. Callers own the surrounding flow, such as role promotion, link purging and session-row cleanup. This file only changes the document.
- `src/modules/users/services/export-profile.ts` — Builds the `profile` section of the personal-data export (GDPR Art. 15). It returns the account as its holder sees it on the account page, plus the date an owner-scheduled deletion falls due. It is stricter than the account pages: if a stored phone can't be read, the whole export fails instead of coming out incomplete.
- `src/modules/users/services/image.ts` — Hands off a just-persisted user to the image digest queue. If the user's write carried a pending image upload, this file enqueues the digest job. It runs after the transaction commits, so a queue failure can't undo the saved user.
- `src/modules/users/services/index.ts` — Barrel and public surface of the users module's service layer. It gathers the per-flow service functions (read, create, update, role, activation, remove, lookups, credentials) into a single `userService` object. The object covers the User document's admin CRUD and search, plus the few reads that sibling modules use. Flows such as authenticate, register, verify, 2FA and erase belong to `account` and are reached through a separate `accountUserService` in the users module's `friends/account.ts`.
- `src/modules/users/services/lookups.ts` — The read side of the `account` end of the users shared kernel. It exposes named, question-oriented lookups over `userRepository` for the User document that `account` authenticates, resets, links to OAuth, and protects with 2FA. Each export is a thin pass-through. Write operations are deliberately not exposed here as raw `save`/`build`/`create` or arbitrary-filter handles, so a sibling module can't reuse them for other purposes.
- `src/modules/users/services/own-account.ts` — Exposes the "doors" through which the `account` module (and the inactivity reaper, purge job, and `ops:reapply-erasures`) reach the user record for operations the admin doors (`updateById`, `removeById`) can't serve: owner profile edits, owner-scheduled deletion (lock, restore, purge), and the reaper's two deletes. Each door narrows the raw `update` / `remove` / `erase` functions, which skip the ban check and staff protection and are therefore `@internal`.
- `src/modules/users/services/personal-data-subject.ts` — Builds the `PersonalDataSubject` (who an export or erasure is about) from a stored user account. Centralizing this means the account export and the erasure cascade give every module the same subject.
- `src/modules/users/services/read.ts` — Read-side service for the users module. It covers admin search, single-document lookups, staff-contact resolution, and the functions that turn loaded user documents into the contract shapes (`User`, `UserListItem`) with per-caller `actions`.
- `src/modules/users/services/reaper.ts` — Supplies the inactivity reaper (`reap:inactive-accounts`) with its per-stage account reads and its minimise stage. Every read is filtered down to customers only, so accounts holding a staff role are never warned, soft-deleted, hard-deleted or minimised by inactivity alone.
- `src/modules/users/services/reencrypt.ts` — Re-encrypts the encrypted fields stored in the `users` collection onto the newest key of their respective key rings. It covers the phone number (PII ring) and the 2FA secrets (a ring owned by `account`, passed in by the caller). It is run by the ops script `reencrypt`.
- `src/modules/users/services/remove.ts` — Implements soft delete, hard delete (erasure), and restore for user accounts. A hard delete runs a transactional cascade of every registered personal-data eraser, deletes the user row, and enqueues an outbox event. Soft delete only stamps `deletedAt`.
- `src/modules/users/services/role-refusal.ts` — Turns a refused role grant into the HTTP answer. A granter who may not hand out roles gets a 403. A role name that cannot be given gets a 422 on the `role` field. The admin create flow and the role door (`src/modules/users/services/role.ts`) share it, so both return the same rejection.
- `src/modules/users/services/role.ts` — Implements the "role door" for users: `assignUserRole` and `revokeUserRole`, the only way an existing account gets or loses a staff role. Each is a distinct state change with its own check and audit row, so repeating one returns a 409 instead of a second success. Authorization is judged by the `assign:Role` grant, not by `access`'s protection of staff accounts.
- `src/modules/users/services/sign-in-methods.ts` — Builds the `signInMethods` section of the account data export. It reports which ways into an account exist (linked OAuth providers and enrolled second factors) as facts about the account. It exists because linked provider identities count as personal data (GDPR Art. 4(1), answered under Art. 15 access requests). They sit on the User document behind `select: false`, so the `profile` section doesn't include them. The file's header points to `docs/modules/users.md#what-this-module-adds-to-the-data-export`.
- `src/modules/users/services/signup.ts` — Account-creation entry points for the users module. Each function is a thin wrapper over `userRepository`. The file exists to give each signup flow (self-service, OAuth, anti-automation decoy, OAuth link/unlink) its own narrowly typed field set, so a caller can't pass fields that flow shouldn't set.
- `src/modules/users/services/update.ts` — Admin-side user update service. It assigns changed fields onto a loaded user document, saves the document in a transaction, reacts to the save (old avatar cleanup, outbox announcement, image-pending enqueue), and records an audit row for admin edits. Like the other services here, it returns a result envelope (`ResponseSuccess`/`ResponseReject`) instead of throwing.

---
[[target-repo_INDEX|← target-repo index]]
