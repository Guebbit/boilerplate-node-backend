---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/modules/account/controllers/
files: 44
updated: 2026-12-19T06:44:10.639246+00:00
---

# src/modules/account/controllers/

## Purpose

This module holds the Express controllers for the account HTTP API (`/account/...`). Each controller is a thin adapter. It validates the request, delegates to an account or two-factor service, and shapes the response. The controllers cover profile, sessions, login and logout, password change and reset, email change, OAuth linking and login, two-factor management, step-up re-authentication, data export, and account deletion and restore. The business rules live in the services. The controllers mainly handle HTTP concerns: cookies, status codes, redirects, and some metrics and audit emission.

## Key parts

- **Profile and sessions**
  - `get-account.ts` returns the full profile, read fresh rather than echoed from the JWT.
  - `get-sessions.ts`, `get-session.ts`, `delete-session.ts`, `post-logout.ts`, `post-logout-everywhere.ts` and `post-session-touch.ts` list, inspect, revoke and keep alive sessions.
  - `get-refresh-token.ts` rotates the refresh cookie in `jwt` session mode.
- **Login flow**
  - `post-login.ts` checks credentials and either issues a session or returns a 2FA or pending-deletion challenge. It also emits the login metrics, audit and analytics.
  - `post-login-2fa.ts`, `post-login-2fa-send.ts` and `post-login-restore.ts` complete the later steps.
- **Passwords**
  - `post-password-change.ts` changes the password using the current one and re-mints the caller's session.
  - `post-reset-request.ts` and `post-reset-confirm.ts` handle the emailed reset flow.
  - `post-password-check.ts` is an advisory, unauthenticated breach check.
- **Email change**
  - `post-email-change.ts`, `post-email-change-confirm.ts`, `post-email-change-resend.ts`, `post-email-change-undo.ts` and `delete-email-change.ts` cover the request, confirm, resend, undo and cancel steps. Confirm and undo are public and use the token as the credential.
- **OAuth**
  - `get-oauth-start.ts` and `get-oauth-callback.ts` handle the login and link redirect flow. The callback redirects to the frontend with `?error=<code>` on most failures.
  - `post-oauth-link-start.ts`, `get-oauth-links.ts` and `delete-oauth-link.ts` manage links for a signed-in account.
- **Two-factor**
  - `get-2fa.ts`, `post-2fa-setup.ts`, `post-2fa-confirm.ts`, `post-2fa-method-send.ts`, `post-2fa-method-remove.ts`, `post-2fa-disable.ts` and `post-2fa-backup-codes.ts` manage factors through `twoFactorService`.
  - Confirming or disabling a factor revokes all sessions, so those controllers re-issue the caller's session.
- **Step-up auth**
  - `get-reauth-methods.ts`, `post-reauth-method-send.ts` and `post-reauth.ts` answer a `401 REAUTH_REQUIRED` challenge from `requireFreshAuth`.
- **Data export and deletion**
  - `post-account-export.ts` and `get-account-export.ts` request an export, report its status and download the file.
  - `delete-account.ts` schedules erasure and clears the session cookie.
  - `post-account-restore.ts` cancels a scheduled deletion using a mailed token.

## How it connects

- **`src/modules/account/services/`**: nearly every controller delegates to `accountService` or `twoFactorService`, such as `getOwnProfile`, `sessionsList`, `requestEmailChange`, `reauth` and `setupTwoFactorMethod`.
- **`src/modules/account/`**: the controllers are the HTTP layer of this parent module.
- **`src/infrastructure/http/`**: controllers rely on shared HTTP infrastructure. This includes middleware such as `requireFreshAuth`, which is mounted on the routes elsewhere and not in the controllers.
- **`src/infrastructure/` and `src/infrastructure/adapters/`**: these are listed as dependencies, but the available evidence doesn't say which parts the controllers use.
- **`src/modules/users/`**: listed as a dependency. `get-account.ts` reads the profile from the users collection, but the evidence doesn't show whether that goes through this module or through the service.
- **`scripts/` and `src/`**: listed as connected in the dependency graph, but the available evidence doesn't describe the relationship.

## Where to start

- `post-login.ts` shows the typical controller shape and the full login flow. It covers validation, delegation to the service, session issuance, challenges, and metrics and audit.
- `get-account.ts` is a small, representative thin adapter. It also explains why the profile is read fresh rather than taken from the token.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_account_controllers["src/modules/account/controllers/"]
    m_scripts["scripts/<br/>93 files"]
    m_src["src/<br/>64 files"]
    m_src_infrastructure["src/infrastructure/<br/>94 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_modules_account["src/modules/account/<br/>182 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>36 files"]
    m_src_modules_users["src/modules/users/<br/>72 files"]
    m_src_modules_account_controllers --- m_scripts
    m_src_modules_account_controllers --- m_src
    m_src_modules_account_controllers --- m_src_infrastructure
    m_src_modules_account_controllers --- m_src_infrastructure_adapters
    m_src_modules_account_controllers --- m_src_infrastructure_http
    m_src_modules_account_controllers --- m_src_modules_account
    m_src_modules_account_controllers --- m_src_modules_account_services
    m_src_modules_account_controllers --- m_src_modules_users
    style m_src_modules_account_controllers stroke-width:3px
```

[[target-repo_scripts|scripts/]] · [[target-repo_src|src/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_modules_account|src/modules/account/]] · [[target-repo_src_modules_account_services|src/modules/account/services/]] · [[target-repo_src_modules_users|src/modules/users/]]

## Files
- `src/modules/account/controllers/delete-account.ts` — Express controller for `DELETE /account`. The authenticated user locks their own account and schedules its erasure. It responds `202` with the request and purge dates and clears the session cookie, because the account's sessions are invalidated by the same write.
- `src/modules/account/controllers/delete-email-change.ts` — Express controller for `DELETE /account/email-change`. It is a thin HTTP adapter that cancels a user's pending email change by delegating to `accountService.cancelPendingEmailChange`.
- `src/modules/account/controllers/delete-oauth-link.ts` — Express controller for `DELETE /account/oauth/links/{provider}`. It is a thin HTTP adapter over `accountService.unlinkOAuthProvider`. It disconnects one OAuth provider from the caller's account and returns the caller's updated list of links.
- `src/modules/account/controllers/delete-session.ts` — Express controller for `DELETE /account/sessions/:sessionId`. It is a thin HTTP adapter that lets an authenticated user revoke one of their own sessions ("log out that device") by delegating to `accountService.sessionRevoke`.
- `src/modules/account/controllers/get-2fa.ts` — Express controller for `GET /account/2fa`. It is a thin HTTP adapter that returns the caller's own second factors and the ones they could still add, by delegating to `twoFactorService.twoFactorStatus`.
- `src/modules/account/controllers/get-account-export.ts` — Express controllers for the account data export: one reports the status of the caller's export, the other streams the finished export file to its owner as a JSON download. The file route is protected by `requireFreshAuth` (mounted elsewhere, on the route), which is the identity proof. The service's ownership query is the authorization.
- `src/modules/account/controllers/get-account.ts` — `GET /account` controller: a thin HTTP adapter over `accountService.getOwnProfile`. It returns the authenticated user's full profile, read fresh from the users collection, rather than echoing the JWT. The token only carries id/email/username/admin, so echoing it would drop `verifiedAt` and `locale`, which the client needs. The response also includes the caller's abilities and idle clock, so a signed-in reload needs no second call.
- `src/modules/account/controllers/get-oauth-callback.ts` — Express controller for `GET /account/oauth/:provider/callback`, the URL a provider's consent screen redirects the browser back to. It validates the CSRF state, exchanges the authorization code (with PKCE), then either links the identity to a signed-in account or logs in or creates an account. Only three outcomes reach the caller directly: a 404 for an unconfigured provider, a 400 for a bad state or verifier, or a 302 to the frontend. All other failures redirect to the frontend with `?error=<code>`, because the browser is mid-navigation and cannot read a JSON body.
- `src/modules/account/controllers/get-oauth-links.ts` — Controller for `GET /account/oauth/links`. It is a thin HTTP adapter that returns the authenticated caller's connected sign-in providers, with when each was connected, by delegating to `accountService.listOAuthLinks`.
- `src/modules/account/controllers/get-oauth-start.ts` — Controller for `GET /account/oauth/:provider`. It starts an OAuth login by setting the cookies the callback will need and redirecting (302) the browser to the provider's consent screen. Unlike the other routes in this module, it answers with a redirect rather than a JSON envelope.
- `src/modules/account/controllers/get-reauth-methods.ts` — Controller for `GET /account/reauth`. It is a thin HTTP adapter over `accountService.reauthMethods`. It reports which ways the caller's account can answer a `401 REAUTH_REQUIRED` challenge.
- `src/modules/account/controllers/get-refresh-token.ts` — Express controller for `POST /account/refresh`. It is a thin HTTP adapter over `accountService.refreshAccessToken`. It exchanges the refresh cookie for a new short-lived access token and rotates the refresh cookie in the same response. It is available in `jwt` session mode only.
- `src/modules/account/controllers/get-session.ts` — Express controller for `GET /account/sessions/:sessionId`. It is a thin HTTP adapter that returns one of the caller's own live sessions by delegating to `accountService.sessionGet`. Someone else's session id, an ended session, an invented id and a malformed id all produce the same 404.
- `src/modules/account/controllers/get-sessions.ts` — Controller for `GET /account/sessions`. It is a thin HTTP adapter that returns the caller's live sessions by delegating to `accountService.sessionsList`.
- `src/modules/account/controllers/post-2fa-backup-codes.ts` — Express controller for `POST /account/2fa/backup-codes`. It is a thin HTTP adapter over `twoFactorService.regenerateBackupCodes`. The endpoint mints a fresh set of ten backup codes and discards the old ones. Per the doc comment, it requires fresh critical auth and a valid 2FA code, for the same reasons `post2faDisable` gives.
- `src/modules/account/controllers/post-2fa-confirm.ts` — Express controller for `POST /account/2fa/methods/{method}/confirm`. It is a thin HTTP adapter over `twoFactorService.confirmTwoFactorMethod`. It confirms a pending two-factor method against a code the caller supplies. It then re-issues the caller's session, because arming a factor revokes all existing sessions.
- `src/modules/account/controllers/post-2fa-disable.ts` — Express controller for `POST /account/2fa/disable`. It is a thin HTTP adapter over `twoFactorService.disableTwoFactor`: it validates the body, calls the service, records a metric, and re-issues a session so the caller stays logged in after the service revokes all sessions.
- `src/modules/account/controllers/post-2fa-method-remove.ts` — Express controller for `POST /account/2fa/methods/{method}/remove`. It is a thin HTTP adapter over `twoFactorService.removeTwoFactorMethod`. It drops one two-factor method and leaves the others armed. The route requires fresh critical auth and a valid code. This stops a stolen-but-fresh session from removing factors one at a time.
- `src/modules/account/controllers/post-2fa-method-send.ts` — Thin HTTP controller for `POST /account/2fa/methods/{method}/send`. It mails the signed-in caller a code for one armed, delivered 2FA method, so someone holding only that factor can prove possession before changing their factors. It validates the path parameter and delegates to `twoFactorService.sendMethodCode`.
- `src/modules/account/controllers/post-2fa-setup.ts` — Express controller for `POST /account/2fa/methods/{method}/setup`. It is a thin HTTP adapter that validates the request and delegates to `twoFactorService.setupTwoFactorMethod` to start (or restart) enrollment of one two-factor method.
- `src/modules/account/controllers/post-account-export.ts` — Express controller for `POST /account/export`. It is a thin HTTP adapter that lets an authenticated caller request an export of their own data. It delegates to `requestExport` and replies `202 Accepted` while the file is built in the background. A link to the finished file is mailed when it is ready.
- `src/modules/account/controllers/post-account-restore.ts` — Express controller for `POST /account/restore`. It consumes the one-time restore token from a mailed link and cancels the account's scheduled deletion. The route is public because the token is the credential. It does not sign the user in.
- `src/modules/account/controllers/post-email-change-confirm.ts` — Express controller for `POST /account/email-change/confirm`. It spends a one-time `email-change` token from the request body and swaps the caller's `pendingEmail` into `email`. The endpoint is deliberately public, like `verify-confirm`: the token in the body is the credential, not a login. A `'verify'` token is refused, because the two token types prove different addresses and must not do each other's work.
- `src/modules/account/controllers/post-email-change-resend.ts` — Express controller for `POST /account/email-change/resend`. It is a thin HTTP adapter over `accountService.resendPendingEmailVerificationFor`. It mails the pending new email address a fresh verification link and answers with the seconds to wait before another resend, mirroring `POST /account/email-verification/resend`.
- `src/modules/account/controllers/post-email-change-undo.ts` — Express controller for `POST /account/email-change/undo`. It spends the one-time undo link sent to the old email address and reverts the account to its previous state. The endpoint is public: the `token` in the request body is the credential.
- `src/modules/account/controllers/post-email-change.ts` — Express controller for `POST /account/email-change`. It is a thin HTTP adapter over `accountService.requestEmailChange`: it validates the body, calls the service, and replies with the account view. The mails and pending-state handling belong to the service.
- `src/modules/account/controllers/post-login-2fa-send.ts` — Express controller for `POST /account/login/2fa/send`. It is a thin HTTP adapter over `twoFactorService.sendLoginCode`: it sends a fresh two-factor code (mail or text) against a live login challenge. The endpoint is public, and the challenge token acts as the credential.
- `src/modules/account/controllers/post-login-2fa.ts` — Express controller for `POST /account/login/2fa`, the second step of a two-factor login. It verifies the challenge issued by `POST /account/login` together with the caller's code, then issues a session the same way `postLogin` does for accounts without a second factor.
- `src/modules/account/controllers/post-login-restore.ts` — Express controller for `POST /account/login/restore`, the final step of a sign-in by an account that is in its deletion grace period. It redeems the deletion "claim check" (challenge), which cancels the pending deletion, and then issues a session the same way `postLogin` does.
- `src/modules/account/controllers/post-login.ts` — Express controller for `POST /account/login`. It validates the optional `remember`/`transport` fields, delegates the credential check to the account service, and then either completes the login (issuing a session) or returns an intermediate challenge for 2FA or pending account deletion. Metrics, audit and analytics for success and failure are emitted here rather than in the service.
- `src/modules/account/controllers/post-logout-everywhere.ts` — HTTP controller for `DELETE /account/sessions`. It is a thin adapter that signs the caller out of every device by delegating to `accountService.logoutEverywhere`, then clears the caller's own refresh cookie and replies with no content.
- `src/modules/account/controllers/post-logout.ts` — Express controller for `POST /account/logout`. It is a thin HTTP adapter over `accountService.logoutCurrentSession`. It logs out only the current session and leaves other devices signed in.
- `src/modules/account/controllers/post-oauth-link-start.ts` — Controller for `POST /account/oauth/links/{provider}`. It starts connecting a sign-in provider to the caller's own, already signed-in account. Unlike the login-style `GET /account/oauth/:provider`, it answers JSON. The client receives an `authorizeUrl` and navigates the browser to it. The cookies set here are what the OAuth callback relies on when the browser returns from the provider.
- `src/modules/account/controllers/post-password-change.ts` — Express controller for `POST /account/password`. It is a thin HTTP adapter over `accountService.passwordChangeWithCurrent`. The caller proves their current password, with no email round-trip as in the reset flow. The service revokes all other sessions, and this controller re-mints the caller's own session so the active tab stays signed in.
- `src/modules/account/controllers/post-password-check.ts` — Express controller for `POST /account/password/check`. It tells a client whether a candidate password appears in known breaches. The endpoint is advisory only and unauthenticated, because signup needs it before an account exists. It never blocks anything. The four password-SET paths stay the real gate and re-check server-side whatever this endpoint returns.
- `src/modules/account/controllers/post-reauth-method-send.ts` — HTTP controller for `POST /account/reauth/methods/{method}/send`. It is a thin adapter over `accountService.sendReauthCode`. It mails an account that has no password the code it needs to pass step-up (re-authentication).
- `src/modules/account/controllers/post-reauth.ts` — Express controller for `POST /account/reauth`, a thin HTTP adapter over `accountService.reauth`. It answers a `401 REAUTH_REQUIRED` challenge from `requireFreshAuth`: the caller re-proves their identity (password, or a mailed code for accounts without a password), and their session is re-minted with a fresh `auth_time` without ending it.
- `src/modules/account/controllers/post-reset-confirm.ts` — Express controller for `POST /account/password/reset/confirm`. It validates the request body, asks the account service to spend the one-time reset token and set the new password, then responds with 204 No Content. The reset token comes from the link in the email sent to the user.
- `src/modules/account/controllers/post-reset-request.ts` — Express controller for `POST /account/password/reset`. It is a thin HTTP adapter over `accountService.requestPasswordReset`. It validates the body shape and then answers with the same empty response at once, whether or not the email belongs to an account. This prevents user enumeration through response content or response time.
- `src/modules/account/controllers/post-session-touch.ts` — Express controller for `POST /account/sessions/current/touch`. It counts the caller's session as active and returns its idle clock, so a client can show a "still there?" prompt based on server-side numbers.
- `src/modules/account/controllers/post-signup.ts` — Express controller for `POST /account/signup`. It is a thin HTTP adapter over the account service's signup. It takes JSON only, because no image or other write to the store happens before registration. On success it also starts email verification and signs the new user in with session cookies.
- `src/modules/account/controllers/post-verify-confirm.ts` — Express controller for `POST /account/email-verification/confirm`. It spends a one-time email verification token (supplied in the request body) and marks the account's email as verified. The endpoint is deliberately public, like `password/reset/confirm` and `restore`: the token is the credential, not a login.
- `src/modules/account/controllers/post-verify-request.ts` — HTTP controller for `POST /account/email-verification/resend`. It is a thin adapter that re-sends the email verification link for the authenticated user (covering the case where the link sent at signup never arrived) by delegating to `accountService.requestEmailVerificationFor`.
- `src/modules/account/controllers/update-account.ts` — Defines the controllers for `PUT /account` (replace) and `PATCH /account` (merge). Both act on the caller's own account. The request has no id, so the id comes from `request.authContext.id`. Both handlers are generated by the shared `createUpdateController` factory. The email is not editable here. It changes only through `POST /account/email-change`.

---
[[target-repo_INDEX|← target-repo index]]
