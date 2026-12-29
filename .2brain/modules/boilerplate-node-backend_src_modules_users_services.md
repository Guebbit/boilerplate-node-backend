---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/users/services/
files: 22
updated: 2026-12-29T06:52:24.187273+00:00
---

# src/modules/users/services/

## Purpose

This module is the service layer of the `users` module. It holds the business operations on the User document: admin create, read, search, update, remove and restore, role assignment, and activation. It also holds the narrower entry points that the `account` module uses for self-service flows, the reaper jobs, and the personal-data export and erasure. Most services return a result envelope (`ResponseSuccess`/`ResponseReject`) rather than throwing.

## Key parts

- **Public surface**
  - `index.ts` assembles `userService`, which controllers and sibling modules call for admin CRUD, search, and shared reads.
  - The account flows (authenticate, register, verify, 2FA, erase) are not here. They sit behind `../friends/account.ts`.
- **Admin operations**
  - `create.ts`, `update.ts`, `remove.ts` (soft delete, hard delete with erasure cascade, restore), `activation.ts`, and `read.ts` (search, lookups, and mapping to `User`/`UserListItem`).
  - `role.ts` is the only way an existing account gains or loses a staff role. `role-refusal.ts` turns refused grants into 403 or 422 responses.
  - `cleared-account.ts` is the shared first step for staff actions: load the account, 404 if missing, 403 if the caller may not manage a staff account.
  - `actions.ts` builds the `User.actions` flags that tell a client what the caller may do to an account.
  - `audit-changes.ts` builds the field-level audit diff and decides which fields are recorded by value and which only by name.
  - `image.ts` enqueues the image digest job after the transaction commits.
- **Shared-kernel `account` end**
  - `lookups.ts` is the read side, with named lookups and `refuseTakenEmail`. It exposes no raw `save`, `build`, `create` or arbitrary-filter handles.
  - `credentials.ts` is the write side, with one narrow mutation per credential or email-state operation.
  - `signup.ts` has typed entry points for self-service signup, OAuth signup, the decoy, and OAuth link/unlink.
  - `own-account.ts` holds the doors for owner profile edits, owner-scheduled deletion, the reaper's deletes, and erasure-state restore. It is the only file meant to reach the `@internal` raw `update`/`remove`.
- **Reaper support**
  - `reaper.ts` holds the reads and minimise stage for inactive-account reaping. It returns customer accounts only and excludes staff.
  - `unverified.ts` holds the writes for the unverified-account job: reminders, lock, and erasure.
- **Data export and erasure**
  - `export-profile.ts` builds the `profile` section of the export.
  - `sign-in-methods.ts` builds the `signInMethods` section (OAuth links and second factors).
  - `personal-data-subject.ts` builds the `PersonalDataSubject` so the export and the erasure cascade use the same subject.
- **Ops**
  - `reencrypt.ts` moves encrypted fields (phone number, 2FA secrets) onto the newest key of their key rings. The `reencrypt` ops script runs it.

## How it connects

- **`access`**: `actions.ts` uses `mayChangeAccount` to protect staff accounts. `cleared-account.ts` applies the same protection. Role changes are judged by the `assign:Role` grant instead.
- **`account` (`src/modules/account/services/`)**: `lookups.ts`, `credentials.ts`, `signup.ts`, `own-account.ts`, `unverified.ts` and `reaper.ts` form the users-side kernel that `account` calls. `account` computes the dates for `unverified.ts` and passes in the 2FA key ring for `reencrypt.ts`. It also hosts the self-service signup (`accountService.signup`) that `create.ts` leaves out.
- **`src/infrastructure/` (persistence, http, adapters, observability) and `src/kernel/`**: The services build on `userRepository`, transactions, and the HTTP result envelopes. They also use the queue and outbox for image digests and announcements. The evidence given does not say which infrastructure piece supplies each of these.
- **`api-keys` and `personal-tokens`**: They appear as graph neighbours. The evidence doesn't describe the relationship, apart from `activation.ts` ending every session on deactivation.

## Where to start

- `index.ts`: it shows the `userService` surface and what is and isn't exposed.
- `update.ts`: it is a typical admin service, with the load, transactional save, post-save reactions, and audit row, and it returns a result envelope.
- `lookups.ts` and `own-account.ts`, if you work on the `account` boundary. They show how the module limits what other modules can do to a user record.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_users_services["src/modules/users/services/"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_access["src/modules/access/<br/>18 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>38 files"]
    m_src_modules_api_keys["src/modules/api-keys/<br/>24 files"]
    m_src_modules_personal_tokens["src/modules/personal-tokens/<br/>24 files"]
    m_src_modules_users["src/modules/users/<br/>38 files"]
    m_src_modules_users_services --- m_src_infrastructure
    m_src_modules_users_services --- m_src_infrastructure_adapters
    m_src_modules_users_services --- m_src_infrastructure_http
    m_src_modules_users_services --- m_src_infrastructure_observability
    m_src_modules_users_services --- m_src_infrastructure_persistence
    m_src_modules_users_services --- m_src_kernel
    m_src_modules_users_services --- m_src_modules_access
    m_src_modules_users_services --- m_src_modules_account_services
    m_src_modules_users_services --- m_src_modules_api_keys
    m_src_modules_users_services --- m_src_modules_personal_tokens
    m_src_modules_users_services --- m_src_modules_users
    style m_src_modules_users_services stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_access|src/modules/access/]] · [[boilerplate-node-backend_src_modules_account_services|src/modules/account/services/]] · [[boilerplate-node-backend_src_modules_api-keys|src/modules/api-keys/]] · [[boilerplate-node-backend_src_modules_personal-tokens|src/modules/personal-tokens/]] · [[boilerplate-node-backend_src_modules_users|src/modules/users/]]

## Files
- `src/modules/users/services/actions.ts` — Builds the `User.actions` block: a set of boolean flags saying what one caller may do to one account. Flags combine the caller's held rules, the protection of staff accounts (`mayChangeAccount` from `access`), and the account's own state (deleted, active, scheduled purge). Clients can therefore avoid offering moves the server would refuse. The presenter only maps the finished block.
- `src/modules/users/services/activation.ts` — Switches a user account on or off via `activate` and `deactivate`. Deactivation is currently a ban, so it also ends every session in the same transaction. Without that, the old tokens would work again as soon as the account was reactivated. Both operations return 409 instead of reporting success on a repeat.
- `src/modules/users/services/audit-changes.ts` — Builds the field-level diff that an account edit stores in its audit row. It serves both the admin edit and the owner's own profile edit. It also fixes which fields are recorded by value and which only by name. The audit collection is append-only and never scrubbed on erasure, so this is a privacy decision.
- `src/modules/users/services/cleared-account.ts` — Provides the shared opening step for every staff action on a user account: load the account, return 404 if it doesn't exist, and return 403 if the caller may not manage a staff account. It lives in one place so that the check can't drift between copies, since a drifted copy would be a privilege bug.
- `src/modules/users/services/create.ts` — Admin-side user creation. It creates a user document without an email confirmation step, because the operator who types the address counts as vouching for it. The new account gets a random password that nobody is told. It optionally grants a role in the same transaction, writes an audit trail, and asks the owner to choose their own password by email. The self-service path is `accountService.signup`, not this file.
- `src/modules/users/services/credentials.ts` — This file is the write side of the users module's `account` end of the shared kernel. It offers one narrow mutation per operation on an account's credentials and email state: password, email verification, email change, the unverified-account clock, inactivity warnings, and two-factor writes. Callers pass in an already-loaded and already-validated `UserDocument`, and the file does not re-check what they have already proven.
- `src/modules/users/services/export-profile.ts` — Builds the `profile` section of the personal-data export (GDPR Art. 15 copy). It returns the account as its holder sees it on the account page, plus the date an owner-scheduled deletion falls due and the previous email address while one is stored.
- `src/modules/users/services/image.ts` — Hands off a just-persisted user to the image digest queue. If the user's write carried a pending image upload, this file enqueues the digest job. It runs after the transaction commits, so a queue failure can't undo the saved user.
- `src/modules/users/services/index.ts` — Barrel for the users module's service layer. It assembles the `userService` object, which is the public surface that controllers and sibling modules call for admin CRUD, search, and a few shared reads on the User document. It also re-exports a few helpers and types. The account flows (authenticate, register, verify, 2FA, erase) are not here. They sit behind `../friends/account.ts`.
- `src/modules/users/services/lookups.ts` — The read side of the `account` end of the users module's shared kernel. It exposes named lookups over `userRepository`, each named for the question it answers, and one write guard (`refuseTakenEmail`). It deliberately publishes no raw `save`, `build`, `create` or arbitrary-filter handles. Each write operation takes only the fields its one caller has and does only the mutation its name promises.
- `src/modules/users/services/own-account.ts` — Exposes the "doors" through which the `account` module reaches the user record for operations the admin doors (`updateById`, `removeById`) can't serve: owner profile edits, owner-scheduled deletion (lock, restore, purge), the inactivity reaper's deletes, and restoring erasure state from the ledger. Each door narrows the raw `update` / `remove` functions, which skip the ban check and staff protection and are `@internal`, so only this file should reach them.
- `src/modules/users/services/personal-data-subject.ts` — Builds the `PersonalDataSubject` (who an export or erasure is about) from a stored user account. Keeping this in one place means the account export and the erasure cascade hand every module the same subject.
- `src/modules/users/services/read.ts` — Read-side service for users: admin search, single-document lookups, and helpers that turn loaded user documents or list rows into the contract shapes (`User`, `UserListItem`) with the caller's permitted actions attached.
- `src/modules/users/services/reaper.ts` — Holds the reads and the minimise stage for the inactivity reaper (`reap:inactive-accounts`). Each reaper stage gets a query that returns only customer accounts. Anyone with a staff role is excluded, because employee accounts end with the employment, decided by a person, and never because of inactivity.
- `src/modules/users/services/reencrypt.ts` — Re-encrypts the encrypted fields stored in the `users` collection onto the newest key of their respective key rings. It covers the phone number (PII ring) and the 2FA secrets (a ring owned by `account`, passed in by the caller). It is run by the ops script `reencrypt`.
- `src/modules/users/services/remove.ts` — Implements soft delete, hard delete (erasure), and restore for user accounts. A hard delete runs a transactional erasure cascade across every module's registered personal-data eraser. Soft delete and restore are reversible state changes on the user document.
- `src/modules/users/services/role-refusal.ts` — Translates a refused role grant into an HTTP rejection. A caller who isn't allowed to hand out roles gets a 403, and a role name that can't be assigned gets a 422 on the `role` field. It is shared by the admin create flow and the role endpoint, so both return the same answers.
- `src/modules/users/services/role.ts` — Defines the "role door" for users: `assignUserRole` and `revokeUserRole`, the only way an existing account gets or loses a staff role. Each call is a state change with its own check and audit row, so a repeat returns 409 instead of a second success. Authorization is judged by the `assign:Role` grant, not by `access`'s protection of staff accounts. Concurrent callers naming different roles both succeed and the last write wins, because there is no `If-Match` fence.
- `src/modules/users/services/sign-in-methods.ts` — Builds the `signInMethods` section of the account data export. It reports which ways into an account exist (linked OAuth providers and enrolled second factors) as facts about the account. It exists because linked provider identities count as personal data (GDPR Art. 4(1), answered under Art. 15 access requests). They sit on the User document behind `select: false`, so the `profile` section doesn't include them. The file's header points to `docs/modules/users.md#what-this-module-adds-to-the-data-export`.
- `src/modules/users/services/signup.ts` — Account-creation service for the users module. It wraps `userRepository` with narrowly typed entry points for each way an account can come into existence (self-service signup, OAuth signup, an anti-automation decoy) and for linking or unlinking OAuth identities. The narrow field types are there so the compiler catches callers passing fields they shouldn't, such as `verifiedAt`.
- `src/modules/users/services/unverified.ts` — Holds the writes behind the `reap:unverified-accounts` job: reminders, lock and erasure of accounts whose email address was never confirmed. Dates are computed by `account` (which owns the settings), and none of these functions check permissions. The confirm that reopens an account is `endUnverifiedClock` in `./credentials`.
- `src/modules/users/services/update.ts` — Admin-side user update service. It assigns changed fields onto a loaded user document, saves the document in a transaction, reacts to the save (old avatar cleanup, outbox announcement, image-pending enqueue), and records an audit row for admin edits. Like the other services here, it returns a result envelope (`ResponseSuccess`/`ResponseReject`) instead of throwing.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
