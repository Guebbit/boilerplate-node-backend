---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/modules/users/services/
files: 21
updated: 2026-12-19T06:45:31.858316+00:00
---

# src/modules/users/services/

## Purpose

This module is the service layer for the users module. It holds the business logic for the `User` document: admin CRUD and search, account creation, soft/hard delete, role changes, activation, and the per-caller `actions` flags that tell clients what they may do to an account. It also provides narrow "doors" that let the sibling `account` module reach the user record without getting raw repository access.

## Key parts

- **Public surface**: `index.ts` assembles `userService`, the object that controllers and sibling modules call. Credential, sign-up, verification, 2FA and erasure flows are not here. They belong to `account` and are reached through `accountUserService` in `src/modules/users/friends/account.ts`.
- **Admin CRUD and reads**:
  - `read.ts` handles search, single lookups, staff-contact resolution, and conversion of documents into the `User` and `UserListItem` contract shapes.
  - `create.ts` handles admin-side creation. It sets a random password nobody is told and emails the owner a link to set their own.
  - `update.ts` assigns fields, saves in a transaction, reacts to the save, and writes an audit row.
  - `remove.ts` handles soft delete, restore, and hard delete. Hard delete runs a transactional erasure cascade across the registered personal-data erasers.
  - `activation.ts` handles `activate` and `deactivate`. Deactivation also ends every session on the account.
  - `role.ts` handles `assignUserRole` and `revokeUserRole`, the only way an existing account gains or loses a staff role. `role-refusal.ts` maps refused grants to 403 or 422 and is shared with `create.ts`.
- **Permissions and guards**:
  - `actions.ts` builds the `User.actions` boolean flags from the caller's rules, staff protection, and the account's state.
  - `cleared-account.ts` is the shared opening step for staff actions: load the account, return 404 if it is missing, and return 403 if the caller may not manage a staff account.
- **Doors for `account` and background jobs**:
  - `lookups.ts` provides read-only, question-shaped lookups over `userRepository`.
  - `credentials.ts` provides narrow write mutations on a loaded `UserDocument`: password, email change and verification, inactivity warning, and 2FA persistence.
  - `signup.ts` provides thin wrappers over `userRepository`. Each signup flow gets its own narrowly typed field set.
  - `own-account.ts` covers owner profile edits, owner-scheduled deletion (lock, restore, purge), and the reaper's deletes. It narrows the `@internal` raw `update`, `remove` and `erase` functions, which skip the ban check and staff protection.
- **Jobs and ops**:
  - `reaper.ts` supplies the inactivity reaper's per-stage reads and its minimise stage. Every read is filtered to customers only, so staff accounts are never touched.
  - `reencrypt.ts` moves the encrypted fields (phone, 2FA secrets) onto the newest key of their key rings. The ops script `reencrypt` runs it.
  - `image.ts` enqueues the image digest job after the transaction commits.
- **Audit and personal-data export**:
  - `audit-changes.ts` builds the field-level diff stored in audit rows. It decides which fields are recorded by value and which only by name, because the audit collection is append-only and never scrubbed on erasure.
  - `export-profile.ts` and `sign-in-methods.ts` build the `profile` and `signInMethods` sections of the personal-data export (GDPR Art. 15). `export-profile.ts` fails the whole export if a stored phone can't be read.
  - `personal-data-subject.ts` builds the `PersonalDataSubject` so export and erasure use the same subject.

## How it connects

- **`access`**: `actions.ts` and `cleared-account.ts` use `access`'s `mayChangeAccount` to protect staff accounts. `role.ts` is judged by the `assign:Role` grant instead.
- **`account` and `account/services`**: `account` is the main consumer of the lookup, credential, signup and own-account doors. It owns sign-up, verification, 2FA and erasure flows. It also owns the key ring for 2FA secrets, which it passes into `reencrypt.ts`. The export and erasure files here supply the user's part of the personal-data export and erasure cascade.
- **`users/` (parent module)**: controllers and sibling modules call `userService`. The `friends/account.ts` file exposes `accountUserService` to `account`.
- **`infrastructure` (adapters and http)**: this module returns `ResponseSuccess`/`ResponseReject` envelopes, which the HTTP layer maps to responses. Background work such as the image digest queue and outbox announcements goes through the adapters.
- **`api-keys`**: it is listed as a dependency, but the supplied file descriptions don't say how they interact, so no relationship is described here.

## Where to start

- `index.ts`: shows the public `userService` surface and where the boundary with `account` lies.
- `read.ts`, then `actions.ts`: the main read path and the per-caller `actions` flags that most other services build on.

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
- `src/modules/users/services/activation.ts` — Implements switching a user account on or off: `activate` and `deactivate`. Deactivation acts as a ban, so it also ends every session on the account in the same save. Otherwise the old tokens would work again as soon as the account was reactivated. Both operations return 409 if the account is already in the requested state.
- `src/modules/users/services/audit-changes.ts` — Builds the field-level diff that an account edit stores in its audit row. It serves both the admin edit and the owner's own profile edit. It also fixes which fields are recorded by value and which only by name. The audit collection is append-only and never scrubbed on erasure, so this is a privacy decision.
- `src/modules/users/services/cleared-account.ts` — Provides the shared opening step for every staff action on a user account: load the account, return 404 if it doesn't exist, and return 403 if the caller may not manage a staff account. It lives in one place so that the check can't drift between copies, since a drifted copy would be a privilege bug.
- `src/modules/users/services/create.ts` — Admin-side user creation. It creates a user with no email-confirmation step, optionally grants a tenant role, and records audit and analytics. The account starts with a random password that nobody is told. The owner is emailed a link to set their own password. The self-service signup path is `accountService.signup`, not this file.
- `src/modules/users/services/credentials.ts` — The write side of the "account" end of the users shared kernel. It holds narrow, single-purpose mutations on a loaded `UserDocument`: password, email change and verification, inactivity warning, and two-factor persistence. Callers own the surrounding flow, such as role promotion, link purging and session-row cleanup. This file only changes the document.
- `src/modules/users/services/export-profile.ts` — Builds the `profile` section of the personal-data export (GDPR Art. 15). It returns the account as its holder sees it on the account page, plus the date an owner-scheduled deletion falls due. It is stricter than the account pages: if a stored phone can't be read, the whole export fails instead of coming out incomplete.
- `src/modules/users/services/image.ts` — Hands off a just-persisted user to the image digest queue. If the user's write carried a pending image upload, this file enqueues the digest job. It runs after the transaction commits, so a queue failure can't undo the saved user.
- `src/modules/users/services/index.ts` — Barrel for the users module's service layer. It assembles the `userService` object, which is the public surface the controllers and sibling modules call. It covers admin CRUD and search on the User document, plus a few reads that siblings use. Credential, sign-up, verification, 2FA and erasure flows belong to `account` and are reached through `accountUserService` in `src/modules/users/friends/account.ts`, not here.
- `src/modules/users/services/lookups.ts` — The read side of the `account` end of the users shared kernel. It exposes named, question-oriented lookups over `userRepository` for the User document that `account` authenticates, resets, links to OAuth, and protects with 2FA. Each export is a thin pass-through. Write operations are deliberately not exposed here as raw `save`/`build`/`create` or arbitrary-filter handles, so a sibling module can't reuse them for other purposes.
- `src/modules/users/services/own-account.ts` — Exposes the "doors" through which the `account` module (and the inactivity reaper, purge job, and `ops:reapply-erasures`) reach the user record for operations the admin doors (`updateById`, `removeById`) can't serve: owner profile edits, owner-scheduled deletion (lock, restore, purge), and the reaper's two deletes. Each door narrows the raw `update` / `remove` / `erase` functions, which skip the ban check and staff protection and are therefore `@internal`.
- `src/modules/users/services/personal-data-subject.ts` — Builds the `PersonalDataSubject` (who an export or erasure is about) from a stored user account. Centralizing this means the account export and the erasure cascade give every module the same subject.
- `src/modules/users/services/read.ts` — Read-side service for the users module. It covers admin search, single-document lookups, staff-contact resolution, and the functions that turn loaded user documents into the contract shapes (`User`, `UserListItem`) with per-caller `actions`.
- `src/modules/users/services/reaper.ts` — Supplies the inactivity reaper (`reap:inactive-accounts`) with its per-stage account reads and its minimise stage. Every read is filtered down to customers only, so accounts holding a staff role are never warned, soft-deleted, hard-deleted or minimised by inactivity alone.
- `src/modules/users/services/reencrypt.ts` — Re-encrypts the encrypted fields stored in the `users` collection onto the newest key of their respective key rings. It covers the phone number (PII ring) and the 2FA secrets (a ring owned by `account`, passed in by the caller). It is run by the ops script `reencrypt`.
- `src/modules/users/services/remove.ts` — Implements soft delete, hard delete (erasure), and restore for user accounts. A hard delete runs a transactional erasure cascade across all registered personal-data erasers. Soft delete only stamps `deletedAt`, so it can be undone.
- `src/modules/users/services/role-refusal.ts` — Translates a refused role grant into an HTTP rejection. A caller who isn't allowed to hand out roles gets a 403. A role name that can't be given gets a 422 on the `role` field. It is shared by the admin create flow and the role door (`src/modules/users/services/role.ts`), so both return the same answer.
- `src/modules/users/services/role.ts` — Implements the "role door" for users: `assignUserRole` and `revokeUserRole`, the only way an existing account gets or loses a staff role. Each is a distinct state change with its own check and audit row, so repeating one returns a 409 instead of a second success. Authorization is judged by the `assign:Role` grant, not by `access`'s protection of staff accounts.
- `src/modules/users/services/sign-in-methods.ts` — Builds the `signInMethods` section of the account data export. It reports which ways into an account exist (linked OAuth providers and enrolled second factors) as facts about the account. It exists because linked provider identities count as personal data (GDPR Art. 4(1), answered under Art. 15 access requests). They sit on the User document behind `select: false`, so the `profile` section doesn't include them. The file's header points to `docs/modules/users.md#what-this-module-adds-to-the-data-export`.
- `src/modules/users/services/signup.ts` — Account-creation entry points for the users module. Each function is a thin wrapper over `userRepository`. The file exists to give each signup flow (self-service, OAuth, anti-automation decoy, OAuth link/unlink) its own narrowly typed field set, so a caller can't pass fields that flow shouldn't set.
- `src/modules/users/services/update.ts` — Admin-side user update service. It assigns changed fields onto a loaded user document, saves the document in a transaction, reacts to the save (old avatar cleanup, outbox announcement, image-pending enqueue), and records an audit row for admin edits. Like the other services here, it returns a result envelope (`ResponseSuccess`/`ResponseReject`) instead of throwing.

---
[[target-repo_INDEX|← target-repo index]]
