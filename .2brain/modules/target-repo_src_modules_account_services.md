---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/modules/account/services/
files: 36
updated: 2026-12-14T14:24:31.145623+00:00
---

# src/modules/account/services/

## Purpose

This directory is the account module's service layer. It holds the business logic for account self-service: signup, login and step-up re-authentication, sessions and logout, password and email changes, profile, two-factor, OAuth, personal-data export, and self-deletion with its erasure bookkeeping. Controllers, workers and nightly reapers call in through the barrel. The service files are the only place in the module that may queue email.

## Key parts

- **Entry point**
  - `index.ts` is the barrel. It gathers the per-flow files into `accountService` and `twoFactorService` and re-exports a few constants and error classes.
  - `caller.ts` is the shared opening for self-service flows: load the caller's account or answer 401, and record audit entries with a derived actor role.
- **Authentication and sessions**
  - `login.ts` proves a password (`login`, `verifyOwnPassword`) but never creates a session.
  - `reauth.ts` decides step-up methods and verifies the proof behind `POST /account/reauth`.
  - `refresh.ts` handles the refresh-token exchange and audits every attempt.
  - `logout.ts` covers revoking a session, logging out, and logging out everywhere.
  - `sessions.ts` lists, exports and erases session data.
  - `revocation.ts` is the single entry point for ending sessions via `revokeFor`, driven by the `REVOCATION` table.
  - `oauth.ts` handles OAuth login, signup and provider connection.
- **Passwords and tokens**
  - `signup.ts` handles `POST /account/signup`.
  - `password.ts`, `password-reset-request.ts` and `password-reset.ts` cover change, request and completion.
  - `breached-passwords/` rejects breached passwords at set time only, and fails open.
  - `tokens.ts` owns the one-time tokens in `verificationtokens` and defines what "live" means.
  - `verification.ts` issues email-verification tokens and queues the mail.
- **Email and profile**
  - `email-change.ts` requests and cancels an email change, keeping the new address as `pendingEmail`.
  - `previous-email-cleanup.ts` is the nightly sweep that forgets the previous address after the undo window.
  - `profile.ts` reads and updates the caller's own profile.
  - `mail.ts` is the single `enqueueEmail` entry point.
- **Two-factor**
  - `two-factor-enrollment.ts` manages status, enrolling, arming and removing factors, and backup codes.
  - `two-factor-challenge.ts` builds, sends and verifies the MFA challenge but does not mint a session.
  - `two-factor-lockout.ts` checks codes behind a per-account wrong-code cap.
  - `two-factor-outcomes.ts` holds the shared responses and notices.
  - `reencrypt.ts` supplies the key ring for re-encrypting TOTP secrets.
- **Deletion and erasure**
  - `account-deletion.ts` implements the self-deletion grace flow.
  - `deletion-sign-in.ts` handles sign-in during the grace period by issuing a restore token.
  - `purge-deletions.ts` is the hourly job that erases accounts once the grace period expires.
  - `erasure-ledger.ts` records erasures so `reapplyErasures` can replay them after a backup restore.
  - `reap-inactive.ts` holds the stages of the inactive-account reaper.
- **Data export**
  - `export.ts` handles the request and download.
  - `export-job.ts` is the worker that builds and mails the export.
  - `export-store.ts` is the streamed disk store.
  - `export-rows.ts` handles shared row-and-file deletion and the nightly reaper.
  - `personal-data-registry.ts` holds the `personalData` sections supplied at boot.
- **Config**
  - `public-config.ts` contributes to the public `GET /config` response.

## How it connects

- **`src/modules/account/controllers/`**: controllers call these services and own the HTTP and cookie side. For example, `post-login-2fa.ts` turns a verified challenge into cookies, and the controller re-mints the session after reauth.
- **`src/modules/users/`**: the `users` module owns the user documents. `reencrypt.ts` supplies the key ring while the users module walks the documents. Staff cancel a deletion through `users`, and `account-deletion.ts` reacts to that as an event.
- **Other account sub-areas**: `../domain/` holds the email-change and revocation rules, `../session/` mints and rotates sessions and tokens, `../oauth/` provides the provider mechanics, `../two-factor/` provides each method's rules, and `../emails.ts` provides the mail copy.
- **Module boundary**: `account` cannot import `src/modules/*`. Because of that, `personal-data-registry.ts` is filled once at boot instead of collecting each module's manifest entry itself.

## Where to start

- `index.ts`: shows which flows the service layer exposes, as `accountService` and `twoFactorService`.
- `caller.ts`: shows the common pattern (load the caller or answer 401, then audit) that most self-service flows follow.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_account_services["src/modules/account/services/"]
    m_scripts["scripts/<br/>88 files"]
    m_src["src/<br/>64 files"]
    m_src_infrastructure["src/infrastructure/<br/>94 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_modules_access["src/modules/access/<br/>21 files"]
    m_src_modules_account["src/modules/account/<br/>182 files"]
    m_src_modules_account_controllers["src/modules/account/controllers/<br/>44 files"]
    m_src_modules_users["src/modules/users/<br/>72 files"]
    m_src_modules_users_services["src/modules/users/services/<br/>21 files"]
    m_src_modules_webhooks["src/modules/webhooks/<br/>72 files"]
    m_src_modules_account_services --- m_scripts
    m_src_modules_account_services --- m_src
    m_src_modules_account_services --- m_src_infrastructure
    m_src_modules_account_services --- m_src_infrastructure_adapters
    m_src_modules_account_services --- m_src_infrastructure_http
    m_src_modules_account_services --- m_src_modules_access
    m_src_modules_account_services --- m_src_modules_account
    m_src_modules_account_services --- m_src_modules_account_controllers
    m_src_modules_account_services --- m_src_modules_users
    m_src_modules_account_services --- m_src_modules_users_services
    m_src_modules_account_services --- m_src_modules_webhooks
    style m_src_modules_account_services stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scripts|scripts/]] · [[target-repo_src|src/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_modules_access|src/modules/access/]] · [[target-repo_src_modules_account|src/modules/account/]] · [[target-repo_src_modules_account_controllers|src/modules/account/controllers/]] · [[target-repo_src_modules_users|src/modules/users/]] · [[target-repo_src_modules_users_services|src/modules/users/services/]] · [[target-repo_src_modules_webhooks|src/modules/webhooks/]]

## Files
- `src/modules/account/services/account-deletion.ts` — Implements the self-deletion grace flow for accounts. The owner's `DELETE /account` locks the account and promises erasure at `purgeAt`. A mailed restore link or a sign-in can cancel it, and `./purge-deletions` erases the account once the grace has run out. Staff cancel through the `users` module, and this file reacts to that as an event.
- `src/modules/account/services/breached-passwords/index.ts` — Refuses breached passwords at password-SET time (signup, reset, change). It never runs on login, because rejecting a login would confirm a guess to an attacker and lock out the user it is meant to help. It has two independent checks: a bundled list of common breached passwords, and the HIBP k-anonymity range API. Both fail open.
- `src/modules/account/services/caller.ts` — Shared opening for account self-service flows: load the authenticated caller's own account or answer 401, and record audit entries with a consistently derived actor role. A valid token for a since-deleted account is treated as unauthenticated (401), not 404, because the route contracts declare no 404 and `isAuth` handles the same case the same way.
- `src/modules/account/services/deletion-sign-in.ts` — Handles the sign-in side of the account-deletion grace period. When an account whose owner scheduled its erasure logs in, no session is created. The caller gets a "claim check" (a restore token) instead. Redeeming that token at `POST /account/login/restore` cancels the deletion and returns what the caller needs to start the session.
- `src/modules/account/services/email-change.ts` — Implements requesting and cancelling an email change (`POST` / `DELETE /account/email-change`). A requested address is parked as `pendingEmail` and never replaces `email` until confirmed. The state-transition rules live in `../domain/email-change`, and confirming or undoing a change is handled in `./verification`.
- `src/modules/account/services/erasure-ledger.ts` — Maintains the erasure ledger: a record of which accounts were erased, scheduled for deletion, or had a deletion canceled, kept longer than the oldest backup (the `auditlogs` trail keeps 180 days and Loki 7, both shorter). After a restore of an old snapshot, `reapplyErasures` replays the ledger so erased accounts are erased again and deletion locks are restored before the app opens.
- `src/modules/account/services/export-job.ts` — The export worker for the account module. It builds one account's personal-data export, streams it into the private export store, and mails the requester a link. It runs from the `worker.account.export` queue, or inline after the response when there is no broker. Sections are collected and appended one at a time, so peak memory is the largest single section and not the whole export.
- `src/modules/account/services/export-rows.ts` — Handles deletion of account export rows and their files. It holds the single row-and-file delete that the export request, the erasure path and the reaper all share, plus the nightly reaper. It is kept separate from `./export.ts` so the module barrel can publish the reaper without also publishing the export build, which reaches every sibling's data.
- `src/modules/account/services/export-store.ts` — Disk-backed store for built personal-data exports. A file lives here until it is downloaded or expires. It is a regenerable copy, not a record: the Mongo export row holds ownership and readiness, and the file is never backed up. Writing and reading are both streamed, so the whole file is never held in memory.
- `src/modules/account/services/export.ts` — Implements the account "data export" feature (`POST /account/export` and `GET /account/export`, GDPR Art. 15/20) as a background job. A request records an `account_export` row and queues a build. A worker (`./export-job.ts`) writes the file, and a mailed link downloads it. Each account has one live export. A `building` row is returned as is, and a `ready` or `failed` one is deleted and replaced by a new request.
- `src/modules/account/services/index.ts` — Barrel and single entry point for the account module's service layer. It gathers the per-flow files in `./services/` into two objects, `accountService` and `twoFactorService`. It also re-exports a few constants and error classes. Callers use these two objects instead of importing flow files by name.
- `src/modules/account/services/login.ts` — Proves a password. `login` authenticates a stranger by email and password, and `verifyOwnPassword` re-confirms a signed-in caller's own password before a sensitive action. Neither function creates a session. Session creation lives in `../session/session`.
- `src/modules/account/services/logout.ts` — Implements deliberate session endings for an account: revoking one of the caller's own sessions, logging out of the current session, and logging out everywhere. Each flow records an audit entry, and the logout flows also emit an analytics event.
- `src/modules/account/services/mail.ts` — This file is the account module's single entry point to `enqueueEmail`. It exists for layering, not logic. The layer rule allows `enqueueEmail` calls only in the service layer, and a lint ban covers controllers, repositories and models. It is a one-function file, so `src/modules/account/two-factor/methods/email.ts` (which is not a service) can import it without pulling in an unrelated service's surface. The copy layer (templates and translated strings) lives in `../emails.ts`, not here.
- `src/modules/account/services/oauth.ts` — Service layer for OAuth login/signup and for connecting a provider to a signed-in account. It sits above the provider mechanics in `../oauth/`, which know nothing about `UserDocument`, audit or analytics. The file's header describes three outcomes: an already-linked identity logs in, an email matching an existing account is refused (linking needs a signed-in session), and anything else signs up a new password-less user. Connecting a provider to a signed-in account is a separate two-step flow.
- `src/modules/account/services/password-reset-request.ts` — Handles requests for a password-set link: the public "forgot password" request, and the setup link sent to admin-created accounts that have no password. It issues a single live reset token and queues the email. Spending the link is handled elsewhere (`./password-reset`).
- `src/modules/account/services/password-reset.ts` — Completes a password reset from its mailed link. It finds the live reset token, validates the new password, then spends the token and writes the password in one transaction, and finally notifies the account owner. Requesting the link lives in `./password-reset-request`.
- `src/modules/account/services/password.ts` — Implements changing an account's password. It holds the password write shared by the change and reset flows, and the signed-in change that first proves the current password. Reset links are handled in `./password-reset`.
- `src/modules/account/services/personal-data-registry.ts` — Holds the list of `personalData` sections that the `account` module knows about. The list is not built here: `account` can't import `src/modules/*` to collect each module's manifest entry, so the list is supplied once at boot and stored in module-level state.
- `src/modules/account/services/previous-email-cleanup.ts` — Implements the nightly `reap:previous-emails` sweep. When an account changes its email, the previous address is kept so the change can be undone through a 7-day undo link. This file forgets that previous address once the link is no longer live, as data minimisation. It ends the account's `changed` state through the `lapse` edge in `src/modules/account/domain/email-change.ts`.
- `src/modules/account/services/profile.ts` — Service functions for the profile a person edits about themselves (`PUT`/`PATCH /account`). It reads the caller's own profile and applies validated profile changes, with analytics, audit and outbox side effects. Email changes (`./email-change`) and password changes (`./password`) start elsewhere.
- `src/modules/account/services/public-config.ts` — Provides the account module's contribution to the public `GET /config` response: how this deployment keeps users signed in, and which OAuth providers it has credentials for. The values are public and constant for the life of the process, so clients can adapt at boot rather than hard-coding their own logic.
- `src/modules/account/services/purge-deletions.ts` — Erases every account whose self-deletion grace period has expired. The `reap:scheduled-deletions` job runs it hourly. Only this purge discharges GDPR Art. 17. The lock applied when deletion is requested is only a restriction. See `docs/understand/data-retention-accounts.md#self-deletion-a-grace-under-one-month`.
- `src/modules/account/services/reap-inactive.ts` — Implements the stages of the inactive-account reaper, kept separate from the cron script so the order the stages run in can be tested. It uses two day-count dials: `minimiseDays` (stage 0) and `inactiveDays` (stages 1–3).
- `src/modules/account/services/reauth.ts` — Implements step-up re-authentication for an already-signed-in account: deciding which methods can prove "it is still me", mailing a step-up code to accounts with no password, and verifying the proof behind `POST /account/reauth`. A password account proves its password. An OAuth-only account proves control of its verified mailbox with a mailed code. The file only decides. Re-minting the session (a fresh `auth_time`) is the controller's job.
- `src/modules/account/services/reencrypt.ts` — Provides the account module's entry point for re-encrypting every enrolled TOTP device secret onto the newest `NODE_TOTP_ENCRYPTION_KEY`. The secrets live on the `users` document, so the walk itself is done by the users module. This file supplies the key ring and the binding rule. It is run by the ops script `reencrypt` (see `@infrastructure/security/reencrypt`).
- `src/modules/account/services/refresh.ts` — Implements the refresh exchange: it trades a refresh token for a new access token, rotates the refresh token, and writes an audit record for every attempt. The rotation is done in `../session/jwt`. This file decides the outcome (missing, invalid, valid, or reused token) and records it.
- `src/modules/account/services/revocation.ts` — Single entry point for ending an account's sessions. `revokeFor` takes a cause from the `REVOCATION` table (`src/modules/account/domain/revocation.ts`), which defines what each cause moves (the session epoch), purges (pending one-time links) and announces (an outbox event). The epoch is what matters, because moving it also invalidates live ACCESS tokens. Deleting session rows and links afterward is housekeeping.
- `src/modules/account/services/sessions.ts` — Service layer for an account's session data: listing the caller's own live sessions (as `GET /account/sessions` publishes them), exporting session metadata for the data export, and erasing sessions and one-time tokens during a hard account deletion. It never exposes credentials. A live refresh token or session id is as good as a password, so clients revoke by family id instead.
- `src/modules/account/services/signup.ts` — Implements `POST /account/signup`. It parses and validates the body, runs the gates (breached-password check, then the anti-automation email policy), and then creates the account through the account user service. It also records audit and analytics events for the outcome. Logging in is handled in `./login`.
- `src/modules/account/services/tokens.ts` — Owns the one-time tokens an account holds in `verificationtokens`: reset, verification, deletion confirmation, email-change and its undo, and the login MFA challenge. It defines what "live" means (exists, right type, not expired) in one place. It also provides the spend-and-act primitive that makes a link single-use, and the shared refusal path for dead links.
- `src/modules/account/services/two-factor-challenge.ts` — Implements the second step of a 2FA login: building the MFA challenge after the first factor passes, sending a code against it, and verifying the code. It deliberately stops short of minting a session. A separate controller, `post-login-2fa.ts` in `src/modules/account/controllers`, turns a verified challenge into cookies.
- `src/modules/account/services/two-factor-enrollment.ts` — Service functions for managing an account's second factors: reporting status, enrolling a method, arming it, removing one or all, and minting backup codes. It decides which method entry to load and when the account-level 2FA flag flips. Each method's own rules live in `../two-factor/registry`.
- `src/modules/account/services/two-factor-lockout.ts` — Checks a typed second-factor code against an account's armed factors, behind a per-account wrong-code cap. Every flow that asks for a code goes through this file. It reserves an attempt atomically before comparing, tries the armed factors and then backup codes, and turns the result into an HTTP-style response.
- `src/modules/account/services/two-factor-outcomes.ts` — Collects what the two-factor flows say back to the caller or account holder. That covers audited outcomes, standard refusals, out-of-band email notices, and the public summary of a method. It is an internal module with no flow of its own. Challenge, enrollment and lockout services share it so their responses and cooldowns stay consistent.
- `src/modules/account/services/verification.ts` — Single place where email-verification tokens are issued and the verification mail is queued. Two kinds of verification share it: proving the account's existing address (signup, explicit re-send) and proving the pending address of an email-change request. Every flow that starts either one goes through here so they cannot drift. Issuing a token atomically replaces the previous token of the same kind, so only the newest email works.

---
[[target-repo_INDEX|← target-repo index]]
