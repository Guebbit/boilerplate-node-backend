---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/account/controllers/
files: 44
updated: 2026-12-29T06:50:24.323536+00:00
---

# src/modules/account/controllers/

## Purpose

This module holds the Express controllers for the account HTTP API under `/account`. Each controller is a thin adapter. It validates the request, calls `accountService` or `twoFactorService`, and shapes the response: a JSON envelope, a 202 or 204, or in the OAuth cases a 302 redirect. Cookie handling, session re-issue, and the login metrics, audit and analytics are done in the controllers. Business rules and mail sending are in the services.

## Key parts

- **Profile and account lifecycle**: `get-account.ts` returns the full profile read fresh from the users collection, plus abilities and the idle clock. `delete-account.ts` locks the account, schedules erasure, answers `202` and clears the session cookie. `post-account-restore.ts` cancels a scheduled deletion with a mailed one-time token and does not sign the user in.
- **Login and session creation**: `post-login.ts` checks credentials and either mints a session or returns an intermediate step (a 2FA challenge or a deletion-pending claim check). `post-login-2fa.ts`, `post-login-2fa-send.ts` and `post-login-restore.ts` complete those steps. `post-logout.ts` and `post-logout-everywhere.ts` end sessions. `get-refresh-token.ts` rotates the refresh cookie (`jwt` session mode only).
- **Session management**: `get-sessions.ts`, `get-session.ts`, `delete-session.ts` and `post-session-touch.ts` list, read, revoke and touch the caller's own sessions.
- **Step-up re-authentication**: `post-reauth.ts`, `get-reauth-methods.ts` and `post-reauth-method-send.ts` answer the `401 REAUTH_REQUIRED` challenge from `requireFreshAuth`. They accept a password, or a mailed code for accounts with no password.
- **Two-factor management**: `get-2fa.ts` and the `post-2fa-*` files cover status, setup, confirm, send-code, remove one method, disable all, and regenerate backup codes. Where a change revokes sessions, the controller re-issues the caller's session so they stay signed in.
- **Password**: `post-password-change.ts` changes the password with the current one and re-issues the caller's session. `post-reset-request.ts` and `post-reset-confirm.ts` handle reset by email. `post-reset-request.ts` answers identically whether or not the email exists. `post-password-check.ts` is an advisory, unauthenticated breach check.
- **Email change**: `post-email-change.ts`, `post-email-change-confirm.ts`, `post-email-change-resend.ts`, `post-email-change-undo.ts` and `delete-email-change.ts` cover request, confirm, resend, undo and cancel. Confirm and undo are public, and the token in the body is the credential.
- **OAuth**: `get-oauth-start.ts` (302 to the provider) and `get-oauth-callback.ts` (validates state and PKCE, then links or logs in, and answers 404, 400 or a 302 to the frontend). `post-oauth-link-start.ts` is the signed-in version and returns JSON with an `authorizeUrl`. `get-oauth-links.ts` and `delete-oauth-link.ts` list and unlink providers.
- **Data export**: `post-account-export.ts` requests an export (`202`, built in the background). `get-account-export.ts` serves the status and the file download. The file route relies on `requireFreshAuth`.

## How it connects

- **`src/modules/account/services/`**: this is the main dependency. Controllers call `accountService` and `twoFactorService` and leave domain logic there.
- **`src/modules/account/session/`**: controllers that mint, rotate or re-issue sessions and cookies (login, 2FA, refresh, reauth, password change, 2FA changes) depend on it. Session invalidation by the services is why those controllers re-issue the caller's session.
- **`src/modules/account/`**: the parent module. The controllers sit under it as its HTTP layer.
- **`src/modules/users/`**: profile reads and account state come from the users data. `get-account.ts` reads fresh rather than echoing the JWT.
- **`src/infrastructure/` (`http`, `config`, `adapters`) and `src/kernel/`**: these supply the HTTP plumbing (such as `requireFreshAuth`), configuration, and shared primitives. The wiring is not visible from the file descriptions, so check the imports.
- **`scripts/docs/`**: a documentation-tooling link. The controllers' doc comments are probably its input, but this is not confirmed.

## Where to start

- `post-login.ts`: it shows the full session-minting flow, with cookies, tokens, the 2FA and restore branches, and the metrics and audit emitted at the controller level. Several other controllers follow the same pattern.
- `get-account.ts`: a short example of the thin-adapter pattern and the response shape the client relies on.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_account_controllers["src/modules/account/controllers/"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_account["src/modules/account/<br/>70 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>38 files"]
    m_src_modules_account_session["src/modules/account/session/<br/>20 files"]
    m_src_modules_users["src/modules/users/<br/>38 files"]
    m_src_modules_account_controllers --- m_scripts_docs
    m_src_modules_account_controllers --- m_src_infrastructure
    m_src_modules_account_controllers --- m_src_infrastructure_adapters
    m_src_modules_account_controllers --- m_src_infrastructure_config
    m_src_modules_account_controllers --- m_src_infrastructure_http
    m_src_modules_account_controllers --- m_src_kernel
    m_src_modules_account_controllers --- m_src_modules_account
    m_src_modules_account_controllers --- m_src_modules_account_services
    m_src_modules_account_controllers --- m_src_modules_account_session
    m_src_modules_account_controllers --- m_src_modules_users
    style m_src_modules_account_controllers stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_account|src/modules/account/]] · [[boilerplate-node-backend_src_modules_account_services|src/modules/account/services/]] · [[boilerplate-node-backend_src_modules_account_session|src/modules/account/session/]] · [[boilerplate-node-backend_src_modules_users|src/modules/users/]]

## Files
- `src/modules/account/controllers/delete-account.ts` — Express controller for `DELETE /account`. The authenticated user locks their own account and schedules its erasure. It responds `202` with the request and purge dates and clears the session cookie, because the account's sessions are invalidated by the same write.
- `src/modules/account/controllers/delete-email-change.ts` — Express controller for `DELETE /account/email-change`. It is a thin HTTP adapter that cancels a user's pending email change by delegating to `accountService.cancelPendingEmailChange`.
- `src/modules/account/controllers/delete-oauth-link.ts` — Express controller for `DELETE /account/oauth/links/{provider}`. It is a thin HTTP adapter over `accountService.unlinkOAuthProvider`. It disconnects one OAuth provider from the caller's account and returns the caller's updated list of links.
- `src/modules/account/controllers/delete-session.ts` — Express controller for `DELETE /account/sessions/:sessionId`. It is a thin HTTP adapter that lets an authenticated user revoke one of their own sessions ("log out that device") by delegating to `accountService.sessionRevoke`.
- `src/modules/account/controllers/get-2fa.ts` — Express controller for `GET /account/2fa`. It is a thin HTTP adapter that returns the caller's own second factors and the ones they could still add, by delegating to `twoFactorService.twoFactorStatus`.
- `src/modules/account/controllers/get-account-export.ts` — Express controllers for `GET /account/export` (export status) and `GET /account/export/file` (download). They let an authenticated user see where their account export stands and stream the finished export file back to them. The service's ownership query is the authorization. The file route relies on `requireFreshAuth` as the identity proof.
- `src/modules/account/controllers/get-account.ts` — `GET /account` controller: a thin HTTP adapter over `accountService.getOwnProfile`. It returns the authenticated user's full profile, read fresh from the users collection, rather than echoing the JWT. The token only carries id/email/username/admin, so echoing it would drop `verifiedAt` and `locale`, which the client needs. The response also includes the caller's abilities and idle clock, so a signed-in reload needs no second call.
- `src/modules/account/controllers/get-oauth-callback.ts` — Express controller for `GET /account/oauth/:provider/callback`, the URL a provider's consent screen redirects the browser back to. It validates the CSRF `state` and PKCE verifier, exchanges the code for an identity, then either links the identity to an already signed-in account or finds or creates the account and begins a login. Callers only see three kinds of outcome. An unknown provider gets a 404. A bad `state` or verifier gets a 400. Everything else is a 302 to the paired frontend, with `?error=<code>` on failure.
- `src/modules/account/controllers/get-oauth-links.ts` — Controller for `GET /account/oauth/links`. It is a thin HTTP adapter that returns the authenticated caller's connected sign-in providers, with when each was connected, by delegating to `accountService.listOAuthLinks`.
- `src/modules/account/controllers/get-oauth-start.ts` — Controller for `GET /account/oauth/:provider`. It starts an OAuth login by setting the cookies the callback needs, then answering with a 302 redirect to the provider's consent screen. This is the one route in the module that returns a redirect instead of a JSON envelope.
- `src/modules/account/controllers/get-reauth-methods.ts` — Controller for `GET /account/reauth`. It is a thin HTTP adapter over `accountService.reauthMethods`. It reports which ways the caller's account can answer a `401 REAUTH_REQUIRED` challenge.
- `src/modules/account/controllers/get-refresh-token.ts` — Express controller for `POST /account/refresh`. It is a thin HTTP adapter over `accountService.refreshAccessToken`. It exchanges the refresh cookie for a new short-lived access token and rotates the refresh cookie in the same response. It is available in `jwt` session mode only.
- `src/modules/account/controllers/get-session.ts` — Express controller for `GET /account/sessions/:sessionId`. It is a thin HTTP adapter that returns one of the caller's own live sessions by delegating to `accountService.sessionGet`.
- `src/modules/account/controllers/get-sessions.ts` — Controller for `GET /account/sessions`. It is a thin HTTP adapter that returns the caller's live sessions by delegating to `accountService.sessionsList`.
- `src/modules/account/controllers/post-2fa-backup-codes.ts` — Express controller for `POST /account/2fa/backup-codes`. It is a thin HTTP adapter over `twoFactorService.regenerateBackupCodes`. The endpoint mints a fresh set of ten backup codes and discards the old ones. Per the doc comment, it requires fresh critical auth and a valid 2FA code, for the same reasons `post2faDisable` gives.
- `src/modules/account/controllers/post-2fa-confirm.ts` — Express controller for `POST /account/2fa/methods/{method}/confirm`. It is a thin HTTP adapter over `twoFactorService.confirmTwoFactorMethod`. It arms a pending 2FA method against a code the caller has received. The response includes backup codes when the account had none at the time the method was armed. Because arming a factor revokes every session, the controller also re-issues the caller's session so they stay signed in.
- `src/modules/account/controllers/post-2fa-disable.ts` — Express controller for `POST /account/2fa/disable`. It is a thin HTTP adapter over `twoFactorService.disableTwoFactor`. It disables every armed second factor and the backup codes, then re-issues the caller's session so they stay signed in.
- `src/modules/account/controllers/post-2fa-method-remove.ts` — Express controller for `POST /account/2fa/methods/{method}/remove`. It is a thin HTTP adapter over `twoFactorService.removeTwoFactorMethod`. It removes one two-factor method and leaves the others armed. After removal it re-issues a session so the caller stays signed in. The handler's doc comment says this needs fresh critical auth and a valid code, so a stolen but fresh session can't strip factors one at a time.
- `src/modules/account/controllers/post-2fa-method-send.ts` — Thin HTTP controller for `POST /account/2fa/methods/{method}/send`. It mails the signed-in caller a code for one armed, delivered 2FA method, so someone holding only that factor can prove possession before changing their factors. It validates the path parameter and delegates to `twoFactorService.sendMethodCode`.
- `src/modules/account/controllers/post-2fa-setup.ts` — Express controller for `POST /account/2fa/methods/{method}/setup`. It is a thin HTTP adapter that validates the request and delegates to `twoFactorService.setupTwoFactorMethod` to start (or restart) enrollment of one two-factor method.
- `src/modules/account/controllers/post-account-export.ts` — Express controller for `POST /account/export`. It is a thin HTTP adapter that lets an authenticated caller request an export of their own data. It delegates to `requestExport` and replies `202 Accepted` while the file is built in the background. A link to the finished file is mailed when it is ready.
- `src/modules/account/controllers/post-account-restore.ts` — Express controller for `POST /account/restore`. It consumes the one-time restore token from a mailed link and cancels the account's scheduled deletion. The route is public because the token is the credential. It does not sign the user in.
- `src/modules/account/controllers/post-email-change-confirm.ts` — Express controller for `POST /account/email-change/confirm`. It spends a one-time `email-change` token from the request body and swaps the caller's `pendingEmail` into `email`. The endpoint is deliberately public, like `verify-confirm`: the token in the body is the credential, not a login. A `'verify'` token is refused, because the two token types prove different addresses and must not do each other's work.
- `src/modules/account/controllers/post-email-change-resend.ts` — HTTP controller for `POST /account/email-change/resend`. It is a thin adapter over `accountService.resendPendingEmailVerificationFor`. It mails the pending new address a fresh verification link and returns the seconds to wait before another resend, the same way `POST /account/email-verification/resend` does. If no email change is pending, it still succeeds and returns `resendAfter` 0.
- `src/modules/account/controllers/post-email-change-undo.ts` — Express controller for `POST /account/email-change/undo`. It spends the one-time undo link sent to the old email address and reverts the account to its previous state. The endpoint is public: the `token` in the request body is the credential.
- `src/modules/account/controllers/post-email-change.ts` — Express controller for `POST /account/email-change`. It is a thin HTTP adapter over `accountService.requestEmailChange`: it validates the body, calls the service, and replies with the account view. The mails and pending-state handling belong to the service.
- `src/modules/account/controllers/post-login-2fa-send.ts` — Express controller for `POST /account/login/2fa/send`. It is a thin HTTP adapter over `twoFactorService.sendLoginCode`: it sends a fresh two-factor code (mail or text) against a live login challenge. The endpoint is public, and the challenge token acts as the credential.
- `src/modules/account/controllers/post-login-2fa.ts` — Express controller for `POST /account/login/2fa`, the second step of a two-factor login. It verifies the challenge issued by `POST /account/login` together with the caller's code, then creates the session the same way `postLogin` does for an account with no second factor.
- `src/modules/account/controllers/post-login-restore.ts` — Express controller for `POST /account/login/restore`. It is the last step of a sign-in by an account that is in its deletion grace period. It redeems the claim check (challenge) issued earlier, which cancels the deletion. It then issues a session the same way `postLogin` does.
- `src/modules/account/controllers/post-login.ts` — Express controller for `POST /account/login`. It checks credentials through `accountService.login`, then either completes the login by minting a session (refresh token, cookies, short-lived access token) or returns an intermediate step (2FA challenge or deletion-pending claim check). Success and failure metrics, audit and analytics are emitted here rather than in the service.
- `src/modules/account/controllers/post-logout-everywhere.ts` — HTTP controller for `DELETE /account/sessions`. It is a thin adapter that signs the caller out of every device by delegating to `accountService.logoutEverywhere`, then clears the caller's own refresh cookie and replies with no content.
- `src/modules/account/controllers/post-logout.ts` — Express controller for `POST /account/logout`. It is a thin HTTP adapter over `accountService.logoutCurrentSession`. It logs out only the current session and leaves other devices signed in.
- `src/modules/account/controllers/post-oauth-link-start.ts` — Controller for `POST /account/oauth/links/{provider}`, the signed-in half of connecting a sign-in provider to an existing account. Unlike the `GET /account/oauth/:provider` login start, it answers JSON. The signed-in client navigates the browser to the returned `authorizeUrl` itself. The cookies set here (state, PKCE verifier, and an `oauth-link` token naming this account) are what the callback trusts when the browser returns from the provider.
- `src/modules/account/controllers/post-password-change.ts` — Express controller for `POST /account/password`. It is a thin HTTP adapter over `accountService.passwordChangeWithCurrent`. It lets an authenticated user change their password by proving the current one, with no email round-trip. The service revokes all other sessions, and this controller re-issues the caller's own session so the active tab stays signed in.
- `src/modules/account/controllers/post-password-check.ts` — Express controller for `POST /account/password/check`. It tells a client whether a candidate password appears in known breaches. The endpoint is advisory only and unauthenticated, because signup needs it before an account exists. It never blocks anything. The four password-SET paths stay the real gate and re-check server-side whatever this endpoint returns.
- `src/modules/account/controllers/post-reauth-method-send.ts` — HTTP controller for `POST /account/reauth/methods/{method}/send`. It is a thin adapter over `accountService.sendReauthCode`. It mails an account that has no password the code it needs to pass step-up (re-authentication).
- `src/modules/account/controllers/post-reauth.ts` — HTTP controller for `POST /account/reauth`. It is a thin adapter over the account service's `reauth` method. It answers a `401 REAUTH_REQUIRED` challenge from `requireFreshAuth`. The caller re-proves their identity with a password, or with a mailed code if the account has no password. The controller then re-mints their session with a fresh `auth_time` without ending the session.
- `src/modules/account/controllers/post-reset-confirm.ts` — Express controller for `POST /account/password/reset/confirm`. It validates the request body, asks the account service to spend the one-time reset token and set the new password, then responds with 204 No Content. The reset token comes from the link in the email sent to the user.
- `src/modules/account/controllers/post-reset-request.ts` — Express controller for `POST /account/password/reset`. It is a thin HTTP adapter over `accountService.requestPasswordReset`. It validates the body shape and then answers with the same empty response at once, whether or not the email belongs to an account. This prevents user enumeration through response content or response time.
- `src/modules/account/controllers/post-session-touch.ts` — Express controller for `POST /account/sessions/current/touch`. It counts the caller's session as active and returns its idle clock, so a client can show a "still there?" prompt based on server-side numbers.
- `src/modules/account/controllers/post-signup.ts` — Express controller for `POST /account/signup`. It is a thin HTTP adapter over `accountService.signup`. It accepts JSON only, since no image is handled before registration. It maps the service result to a 201 response, a rejection response, or a database-error response. On a real signup it also starts email verification and signs the user in.
- `src/modules/account/controllers/post-verify-confirm.ts` — Express controller for `POST /account/email-verification/confirm`. It spends a one-time email verification token (supplied in the request body) and marks the account's email as verified. The endpoint is deliberately public, like `password/reset/confirm` and `restore`: the token is the credential, not a login.
- `src/modules/account/controllers/post-verify-request.ts` — HTTP controller for `POST /account/email-verification/resend`. It's a thin adapter that re-sends the email verification link for the authenticated caller, which covers mail from signup that never arrived. The decision about which account states can't be verified belongs to the service, so no other caller can bypass it (see `src/modules/account/services/verification.ts`).
- `src/modules/account/controllers/update-account.ts` — Defines the controllers for `PUT /account` (replace) and `PATCH /account` (merge). Both act on the caller's own account. The request carries no id, so the id comes from `request.authContext.id`. Email is not editable here. It changes only through `POST /account/email-change`.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
