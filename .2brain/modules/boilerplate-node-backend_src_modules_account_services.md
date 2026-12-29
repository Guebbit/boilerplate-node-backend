---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/account/services/
files: 38
updated: 2026-12-29T06:50:37.876636+00:00
---

# src/modules/account/services/

## Purpose

This is the service layer of the `account` module. It holds the business logic for a person's own account: signup, login, logout and refresh, OAuth, password and email changes, two-factor authentication, personal-data export, and the lifecycle of deleting or reaping accounts. Each flow has its own file. Controllers call into these services, and the layer rule keeps side effects such as `enqueueEmail` here and out of controllers, repositories and models.

## Key parts

- **Entry point**: `index.ts` imports one file per flow. It exposes their operations on two objects, `accountService` and `twoFactorService`, and re-exports constants, error classes and pure helpers by name. The two objects never call each other, so a caller of `accountService.login` isn't coupled to 2FA in TypeScript.
- **Authentication and sessions**
  - `login.ts` proves a password but creates no session.
  - `signup.ts` runs the breached-password and email-policy gates, then creates the account.
  - `logout.ts`, `refresh.ts` and `reauth.ts` handle ending sessions, the refresh exchange, and step-up re-authentication.
  - `revocation.ts` is the single place sessions are ended, driven by the `REVOCATION` table in `../domain/revocation.ts`.
  - `sessions.ts` lists and deletes an account's session data.
  - `oauth.ts` is the OAuth login/signup layer, plus connecting a provider to a signed-in account.
- **Passwords**
  - `password.ts` is the shared password write and the signed-in change.
  - `password-reset-request.ts` and `password-reset.ts` cover asking for a reset link and spending it.
  - `breached-passwords/` rejects breached passwords only when a password is set, never at login. It combines a bundled list with the HIBP range API, and both checks fail open.
- **Two-factor**
  - `two-factor-enrollment.ts` manages second factors.
  - `two-factor-challenge.ts` handles the second login step.
  - `two-factor-lockout.ts` checks codes behind a per-account wrong-code cap.
  - `two-factor-outcomes.ts` is internal and holds the shared responses.
  - `reencrypt.ts` supplies the key ring for re-encrypting TOTP secrets.
- **Email and tokens**
  - `email-change.ts` requests and cancels an email change, parking the new address as `pendingEmail`.
  - `email-change-undo.ts` is the "this wasn't me" link.
  - `verification.ts` issues and mails verification links.
  - `tokens.ts` owns the one-time tokens in `verificationtokens`: issue, find, spend and redeem.
  - `mail.ts` is the one-function wrapper around `enqueueEmail`.
- **Account deletion and retention**
  - `account-deletion.ts` and `deletion-sign-in.ts` cover self-deletion with a grace period and the sign-in "claim check".
  - `purge-deletions.ts` does the erasure once the grace period ends.
  - `erasure-ledger.ts` records erasures so they can be replayed after a backup restore.
  - `reap-unverified.ts`, `reap-inactive.ts` and `previous-email-cleanup.ts` are the scheduled sweeps.
- **Data export**
  - `export.ts` handles the request and the one live export per account.
  - `export-job.ts` is the worker that builds the file.
  - `export-store.ts` is the disk-backed file store.
  - `export-rows.ts` deletes rows and files, and holds the reaper.
  - `personal-data-registry.ts` holds the list of `personalData` sections, supplied once at boot.
  - `sessions.ts` also supplies session metadata for the export.
- **Profile and config**: `profile.ts` handles self-edits of the profile. `public-config.ts` contributes to the public `GET /config` response. `caller.ts` has the shared helpers that load the caller's own account, re-read it inside a credential write, and write audit entries. A token for a deleted account is treated as 401.

## How it connects

- **`../controllers/`**: controllers call these services and turn the results into HTTP responses. For example, `post-login-2fa.ts` turns a verified challenge into cookies, and the controller re-mints the session after re-authentication.
- **`../session/`**: session creation (`../session/session`) and refresh-token rotation (`../session/jwt`) live there. `login.ts` and `refresh.ts` deliberately stop short of this or defer to it.
- **`../domain/` and `../two-factor/`**: the domain rules decide which email-change event applies (`../domain/email-change`) and which revocation cause applies (`../domain/revocation`). Per-method 2FA rules live in `../two-factor/registry`. `../oauth/` holds the provider mechanics that `oauth.ts` sits on top of.
- **`src/modules/users/`**: the users module owns the user documents. It does the TOTP re-encryption walk for `reencrypt.ts`, and staff cancel a deletion through it. The account module learns of that cancellation through an event.
- **`src/infrastructure/`**: the services use persistence for the Mongo documents and transactions, adapters for outbound calls, and observability for audit and analytics. Config feeds `public-config.ts`. Deletion jobs and the export worker run from queues and cron scripts under `scripts/`.
- **`src/infrastructure/security/reencrypt`**: the `reencrypt` ops script uses `reencrypt.ts`.

## Where to start

- `index.ts`: it shows every flow in the layer and how the `accountService` and `twoFactorService` split is organised.
- `tokens.ts` and `revocation.ts`: they are the shared primitives for one-time links and session endings, and many other flows build on them. After those, read a single flow such as `login.ts` or `password-reset.ts`.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_account_services["src/modules/account/services/"]
    m_scripts["scripts/<br/>77 files"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_access["src/modules/access/<br/>18 files"]
    m_src_modules_account["src/modules/account/<br/>70 files"]
    m_src_modules_account_controllers["src/modules/account/controllers/<br/>44 files"]
    m_src_modules_account_session["src/modules/account/session/<br/>20 files"]
    m_src_modules_users["src/modules/users/<br/>38 files"]
    m_src_modules_users_services["src/modules/users/services/<br/>22 files"]
    m_src_modules_account_services --- m_scripts
    m_src_modules_account_services --- m_src_infrastructure
    m_src_modules_account_services --- m_src_infrastructure_adapters
    m_src_modules_account_services --- m_src_infrastructure_config
    m_src_modules_account_services --- m_src_infrastructure_http
    m_src_modules_account_services --- m_src_infrastructure_observability
    m_src_modules_account_services --- m_src_infrastructure_persistence
    m_src_modules_account_services --- m_src_kernel
    m_src_modules_account_services --- m_src_modules_access
    m_src_modules_account_services --- m_src_modules_account
    m_src_modules_account_services --- m_src_modules_account_controllers
    m_src_modules_account_services --- m_src_modules_account_session
    m_src_modules_account_services --- m_src_modules_users
    m_src_modules_account_services --- m_src_modules_users_services
    style m_src_modules_account_services stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_access|src/modules/access/]] · [[boilerplate-node-backend_src_modules_account|src/modules/account/]] · [[boilerplate-node-backend_src_modules_account_controllers|src/modules/account/controllers/]] · [[boilerplate-node-backend_src_modules_account_session|src/modules/account/session/]] · [[boilerplate-node-backend_src_modules_users|src/modules/users/]] · [[boilerplate-node-backend_src_modules_users_services|src/modules/users/services/]]

## Files
- `src/modules/account/services/account-deletion.ts` — Implements the owner's self-deletion with a grace period. `DELETE /account` locks the account and promises erasure at `purgeAt`. A mailed restore link or a sign-in can cancel the deletion, and `./purge-deletions` performs the erasure. Staff cancel through the `users` module, and the account module learns of it through an event.
- `src/modules/account/services/breached-passwords/index.ts` — Refuses breached passwords at password-SET time (signup, reset, change). It never runs on login, because rejecting a login would confirm a guess to an attacker and lock out the user it is meant to help. It has two independent checks: a bundled list of common breached passwords, and the HIBP k-anonymity range API. Both fail open.
- `src/modules/account/services/caller.ts` — Shared opening helpers for the account module's self-service flows: load the caller's own account (or answer 401), re-read it safely inside a credential write's transaction, and write audit entries with a consistent actor role. A verified token for a since-deleted account is treated as unauthenticated (401), not 404. The route contract declares no 404, and `isAuth` handles the same case the same way.
- `src/modules/account/services/deletion-sign-in.ts` — Handles the sign-in side of the account-deletion grace period. When an account has scheduled its own erasure, login does not create a session. It returns a short-lived "claim check" (a `DeletionPending` body). Redeeming that check at `POST /account/login/restore` cancels the deletion and returns what the caller needs to start the session.
- `src/modules/account/services/email-change-undo.ts` — Implements the "this wasn't me" undo link of an email change, mailed to the address the account had before. Besides restoring or canceling the email change, it strips what the person who changed the address might have used to get back in: the password, every OAuth provider link, and any authenticator app armed since the change was requested. It then mails a link to choose a new password.
- `src/modules/account/services/email-change.ts` — Implements requesting and cancelling an account email change (`POST` / `DELETE /account/email-change`). A requested address is parked as `pendingEmail` and never replaces `email` until it is confirmed. Confirming lives in `./verification` and undoing in `./email-change-undo`. Which event applies in which state is decided by `../domain/email-change`.
- `src/modules/account/services/erasure-ledger.ts` — The erasure ledger records which accounts were erased, scheduled for deletion, or had a deletion canceled. Rows are kept longer than the oldest backup. After an old snapshot is restored, `ops:reapply-erasures` replays the ledger to erase those accounts again and restore deletion locks before the app opens. The ledger is needed because a restore also rolls back the `auditlogs` trail, and log lines can't be replayed.
- `src/modules/account/services/export-job.ts` — The export worker for the account module. It builds one account's personal-data export, streams it into the private export store, and mails the requester a link. It runs from the `worker.account.export` queue, or inline after the response when there is no broker. Sections are collected and appended one at a time, so peak memory is the largest single section and not the whole export.
- `src/modules/account/services/export-rows.ts` — Handles deletion of account export rows and their files. It holds the single row-and-file delete that the export request, the erasure path and the reaper all share, plus the nightly reaper. It is kept separate from `./export.ts` so the module barrel can publish the reaper without also publishing the export build, which reaches every sibling's data.
- `src/modules/account/services/export-store.ts` — Disk-backed store for built personal-data exports. A file lives here until it is downloaded or expires. It is a regenerable copy, not a record: the Mongo export row holds ownership and readiness, and the file is never backed up. Writing and reading are both streamed, so the whole file is never held in memory.
- `src/modules/account/services/export.ts` — Implements the account "data export" feature (`POST /account/export` and `GET /account/export`, GDPR Art. 15/20) as a background job. A request records an `account_export` row and queues a build. A worker (`./export-job.ts`) writes the file, and a mailed link downloads it. Each account has one live export. A `building` row is returned as is, and a `ready` or `failed` one is deleted and replaced by a new request.
- `src/modules/account/services/index.ts` — The single entry point for the account module's service layer. It imports one file per flow (signup, login, logout, refresh, OAuth, and so on) and exposes their operations on two objects: `accountService` and `twoFactorService`. Constants, error classes and pure helpers are re-exported by name. The split is deliberate. Neither group calls the other, so a caller of `accountService.login` isn't coupled to 2FA in TypeScript.
- `src/modules/account/services/login.ts` — Proves a password. `login` authenticates a stranger by email and password, and `verifyOwnPassword` re-confirms a signed-in caller's own password before a sensitive action. Neither function creates a session. Session creation lives in `../session/session`.
- `src/modules/account/services/logout.ts` — Implements deliberate session endings for an account: revoking one of the caller's own sessions, logging out of the current session, and logging out everywhere. Each flow records an audit entry, and the logout flows also emit an analytics event.
- `src/modules/account/services/mail.ts` — The account module's single entry point to `enqueueEmail`. It exists for layering, not logic: the layer rule keeps every `enqueueEmail` call in the service layer (linted out of controllers, repositories and models). It is deliberately a one-function file so that `two-factor/methods/email.ts`, which isn't a service, can use it without importing an unrelated service's surface.
- `src/modules/account/services/oauth.ts` — OAuth login/signup layer for the account module. It is the OAuth counterpart to `login` and `signup`, and it sits one layer above the provider mechanics in `../oauth/`. Those provider files know nothing about `UserDocument`, audit or analytics. Per the module doc, the sign-in flow has three outcomes: an already-linked identity logs in, an email matching an existing account is refused (linking needs a signed-in session), and anything else signs up a fresh, password-less user. The file also holds the two-step flow for connecting a provider to a signed-in account.
- `src/modules/account/services/password-reset-request.ts` — Handles asking for a password-set link. It covers the public "forgot password" request and the setup link sent to admin-created accounts that have no password yet. Spending the link is handled elsewhere, in `./password-reset`.
- `src/modules/account/services/password-reset.ts` — Completes a password reset from its mailed link. It finds the live reset token, checks the new password, then spends the token and writes the password in one transaction. It then notifies the account owner. Requesting the link lives in `./password-reset-request`.
- `src/modules/account/services/password.ts` — Implements changing an account's password: the shared write used by both the signed-in change and the reset flow, plus the signed-in change that first verifies the current password. Reset-link handling lives in `./password-reset`.
- `src/modules/account/services/personal-data-registry.ts` — Holds the list of `personalData` sections that the `account` module knows about. The list is not built here: `account` can't import `src/modules/*` to collect each module's manifest entry, so the list is supplied once at boot and stored in module-level state.
- `src/modules/account/services/previous-email-cleanup.ts` — Implements the nightly `reap:previous-emails` sweep. It forgets the previous email address of every account whose undo window for an email change has ended. Sessions and one-time tokens need no sweep, because each row carries its own TTL date and the database deletes it.
- `src/modules/account/services/profile.ts` — Service functions for the profile a person edits about themselves (`PUT`/`PATCH /account`). It reads the caller's own profile and applies validated profile changes, with analytics, audit and outbox side effects. Email changes (`./email-change`) and password changes (`./password`) start elsewhere.
- `src/modules/account/services/public-config.ts` — Provides the account module's contribution to the public `GET /config` response: how this deployment keeps users signed in, and which OAuth providers it has credentials for. The values are public and constant for the life of the process, so clients can adapt at boot rather than hard-coding their own logic.
- `src/modules/account/services/purge-deletions.ts` — Erases every account whose self-deletion grace period has expired. The `reap:scheduled-deletions` job runs it hourly. Only this purge discharges GDPR Art. 17. The lock applied when deletion is requested is only a restriction. See `docs/understand/data-retention-accounts.md#self-deletion-a-grace-under-one-month`.
- `src/modules/account/services/reap-inactive.ts` — Implements the stages of the inactive-account reaper, kept separate from the cron script so the order the stages run in can be tested. It uses two day-count dials: `minimiseDays` (stage 0) and `inactiveDays` (stages 1–3).
- `src/modules/account/services/reap-unverified.ts` — Implements the hourly `reap:unverified-accounts` job. It ends accounts whose email address was never confirmed, in this order: reminder mails, then a lock, then erasure. Confirming the address stops the process. The file's header links to `docs/understand/data-retention-accounts.md#never-confirmed-locked-then-erased`.
- `src/modules/account/services/reauth.ts` — Implements step-up re-authentication, which lets a signed-in caller prove "it is still me". A password account proves its password. An OAuth-only account has no password, so it proves control of its verified mailbox with a mailed code. This file only decides whether the proof is valid. Re-minting the session (a fresh `auth_time`) is the controller's job.
- `src/modules/account/services/reencrypt.ts` — Provides the account module's entry point for re-encrypting every enrolled TOTP device secret onto the newest `NODE_TOTP_ENCRYPTION_KEY`. The secrets live on the `users` document, so the walk itself is done by the users module. This file supplies the key ring and the binding rule. It is run by the ops script `reencrypt` (see `@infrastructure/security/reencrypt`).
- `src/modules/account/services/refresh.ts` — Implements the refresh exchange: it trades a refresh token for a new access token, rotates the refresh token, and writes an audit record for every attempt. The rotation is done in `../session/jwt`. This file decides the outcome (missing, invalid, valid, or reused token) and records it.
- `src/modules/account/services/revocation.ts` — Single place where an account's sessions are ended. Given a cause from the `REVOCATION` table (`../domain/revocation.ts`), it moves the session epoch when the cause owns it (which also invalidates live access tokens), announces the revocation via the outbox when the cause announces, then deletes session rows and, when the cause purges them, pending one-time links.
- `src/modules/account/services/sessions.ts` — Service layer for an account's own session data. It supplies the live-session listing behind `GET /account/sessions`, the session metadata for the data export, and the session and token deletion used in a hard account erasure. It never exposes credentials. A live refresh token or session id is as good as a password, so clients revoke by family id.
- `src/modules/account/services/signup.ts` — Implements `POST /account/signup`. It parses the body, runs a series of gates (breached-password check, anti-automation email policy), then creates a self-service account. The account gets no role. Logging in lives in `./login`. The file also writes the audit and analytics records for each attempt.
- `src/modules/account/services/tokens.ts` — Owns the one-time tokens an account holds in `verificationtokens`: password reset, email verification, deletion confirmation, email change and its undo, and the login MFA challenge. It defines what "live" means in one place and provides issue, find, spend and redeem primitives. Spending always happens in the same transaction as the action the link unlocks.
- `src/modules/account/services/two-factor-challenge.ts` — Implements the second step of a 2FA login: building the MFA challenge, delivering a code against it, and verifying the code. It deliberately stops short of minting a session. `src/modules/account/controllers/post-login-2fa.ts` turns a verified challenge into cookies.
- `src/modules/account/services/two-factor-enrollment.ts` — Account-side service for managing second factors: reporting status, starting enrollment of a method, arming it, removing one or all, and minting backup codes. It decides which method entry to load and when the account-level flag flips. Each method's own rules live in `../two-factor/registry`.
- `src/modules/account/services/two-factor-lockout.ts` — Checks a typed code against an account's armed second factors, behind a per-account wrong-code cap. Every flow that asks for a code goes through here. It reserves an attempt atomically, walks the factors, falls back to backup codes, and turns the outcome into a response.
- `src/modules/account/services/two-factor-outcomes.ts` — Internal module holding what the two-factor flows say back to callers: audited outcomes, standard rejections, fire-and-forget email notices, and a method's public summary. It has no flow of its own. It exists so the challenge, enrollment and lockout flows share one set of responses and cannot drift apart.
- `src/modules/account/services/verification.ts` — Single place for issuing and mailing email-verification links. It serves two kinds of verification: proving the address an account already has (signup, explicit re-send) and proving the address requested by `POST /account/email-change`. Every flow that starts either one goes through this file, so the two cannot drift. Issuing a link replaces the previous token of the same kind atomically, so the newest email is the one that works.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
