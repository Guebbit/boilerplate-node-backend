---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Scenario_Harness_Live_Account_Module
---

```mermaid
graph LR
    Scenario_Harness_Credential_Resolution_Kernel["Scenario Harness & Credential Resolution Kernel"]
    Account_Lifecycle_Controller_Surface["Account Lifecycle Controller Surface"]
    Account_Domain_Services_Session_Persistence["Account Domain Services & Session Persistence"]
    Scenario_Harness_Credential_Resolution_Kernel -- "Middleware resolves credential and populates request context for controllers" --> Account_Lifecycle_Controller_Surface
    Scenario_Harness_Credential_Resolution_Kernel -- "Harness injects test doubles and seeds data for domain services" --> Account_Domain_Services_Session_Persistence
    Account_Lifecycle_Controller_Surface -- "Controller delegates to domain service" --> Account_Domain_Services_Session_Persistence
    Account_Domain_Services_Session_Persistence -- "Implements kernel credential-resolution port and registers resolver" --> Scenario_Harness_Credential_Resolution_Kernel
```

## Details

The scenario/live-test harness (ephemeral Mongo, live broker, OAuth fake) plus the account module's repository and the kernel's credential-resolution entry points (resolveBearer/resolveCookie/resolveCredential) that the harness drives. This is the runtime consumer of the personas bundle and the permission model that the contract pipeline generates — the personas seeded here are exactly the rows the role matrix renders.

### Scenario Harness & Credential Resolution Kernel
The test/live-test infrastructure (ephemeral Mongo via live-broker.ts, OAuth fake via oauth-fake.ts) plus the kernel's credential-resolution entry points (resolveBearer, resolveCookie, resolveCredential) and the authorization middleware (getAuth, continueWithSession) that dispatches on credential type. This group also contains the controllers most tightly coupled to the auth flow (OAuth callback, OAuth links, 2FA verification, account export status) because they are the primary entry points the harness drives end-to-end. The harness seeds personas into the ephemeral store, then exercises the full credential-resolution → authorization → controller path.

**Related Classes/Methods**:

- `src.kernel.authentication.resolveCredential`:171-174
- `src.kernel.authentication.resolveBearer`:132-136
- `src.kernel.middlewares.authorizations.continueWithSession`:237-259
- `scenarios.support.doubles.account.oauth-fake.fakeOAuthProvider`:32-57

**Source Files:**

- `scenarios/support/doubles/account/oauth-fake.ts`
  - `scenarios.support.doubles.account.oauth-fake.fakeOAuthProvider` (L32-L57) - Class
  - `scenarios.support.doubles.account.oauth-fake.fakeOAuthProvider.authorizeUrl` (L40-L41) - Method
  - `scenarios.support.doubles.account.oauth-fake.fakeOAuthProvider.exchangeCode` (L43-L56) - Method
- `scenarios/support/live-broker.ts`
  - `scenarios.support.live-broker.ManagementTarget` (L155-L162) - Interface
  - `scenarios.support.live-broker.QUEUE_LIST` (L187-L192) - Class
  - `scenarios.support.live-broker.QUEUE_LIST.transform() callback` (L191-L191) - Function
- `src/kernel/authentication.ts`
  - `src.kernel.authentication.resolveBearer` (L132-L136) - Class
  - `src.kernel.authentication.resolveBearer.then() callback` (L136-L136) - Function
  - `src.kernel.authentication.resolveCookie` (L146-L150) - Class
  - `src.kernel.authentication.resolveCookie.then() callback` (L150-L150) - Function
  - `src.kernel.authentication.resolveCredential` (L171-L174) - Class
  - `src.kernel.authentication.resolveCredential.then() callback` (L173-L173) - Function
- `src/kernel/middlewares/authorizations.ts`
  - `src.kernel.middlewares.authorizations.continueWithSession` (L237-L259) - Class
  - `src.kernel.middlewares.authorizations.continueWithSession.resolution.then() callback` (L246-L257) - Function
  - `src.kernel.middlewares.authorizations.continueWithCookie.resolveFromCookie` (L330-L344) - Class
  - `src.kernel.middlewares.authorizations.continueWithCookie.resolveFromCookie.continueWithSession('cookie') callback` (L340-L342) - Function
  - `src.kernel.middlewares.authorizations.getAuth` (L393-L449) - Class
  - `src.kernel.middlewares.authorizations.getAuth.then() callback` (L427-L436) - Function
  - `src.kernel.middlewares.authorizations.getAuth.continueWithSession('bearer') callback` (L447-L447) - Function
- `src/modules/account/controllers/get-2fa.ts`
  - `src.modules.account.controllers.get-2fa.get2fa` (L17-L31) - Class
  - `src.modules.account.controllers.get-2fa.get2fa.then() callback` (L22-L29) - Function
- `src/modules/account/controllers/get-account-export.ts`
  - `src.modules.account.controllers.get-account-export.getAccountExport` (L44-L82) - Class
  - `src.modules.account.controllers.get-account-export.getAccountExport.then() callback` (L49-L72) - Function
  - `src.modules.account.controllers.get-account-export.getAccountExport.catch() callback` (L73-L81) - Function
- `src/modules/account/controllers/get-oauth-callback.ts`
  - `src.modules.account.controllers.get-oauth-callback.signedInUserId` (L83-L90) - Class
  - `src.modules.account.controllers.get-oauth-callback.signedInUserId.then() callback` (L87-L88) - Function
  - `src.modules.account.controllers.get-oauth-callback.getOAuthCallback` (L99-L356) - Class
  - `src.modules.account.controllers.get-oauth-callback.then() callback` (L193-L202) - Function
  - `src.modules.account.controllers.get-oauth-callback.then() callback.then() callback` (L194-L201) - Function
  - `src.modules.account.controllers.get-oauth-callback.catch() callback` (L212-L234) - Function
  - `src.modules.account.controllers.get-oauth-callback.getOAuthCallback.then() callback` (L243-L312) - Function
  - `src.modules.account.controllers.get-oauth-callback.getOAuthCallback.then() callback.then() callback.then() callback` (L292-L299) - Function
  - `src.modules.account.controllers.get-oauth-callback.getOAuthCallback.then() callback.then() callback` (L303-L311) - Function
  - `src.modules.account.controllers.get-oauth-callback.getOAuthCallback.catch() callback` (L313-L355) - Function
- `src/modules/account/controllers/get-oauth-links.ts`
  - `src.modules.account.controllers.get-oauth-links.getOAuthLinks` (L17-L21) - Class
  - `src.modules.account.controllers.get-oauth-links.getOAuthLinks.then() callback` (L20-L20) - Function
- `src/modules/account/controllers/get-sessions.ts`
  - `src.modules.account.controllers.get-sessions.getSessions` (L17-L27) - Class
  - `src.modules.account.controllers.get-sessions.getSessions.then() callback` (L23-L25) - Function
- `src/modules/account/controllers/post-2fa-confirm.ts`
  - `src.modules.account.controllers.post-2fa-confirm.post2faConfirm` (L22-L67) - Class
  - `src.modules.account.controllers.post-2fa-confirm.post2faConfirm.then() callback` (L40-L64) - Function
  - `src.modules.account.controllers.post-2fa-confirm.post2faConfirm.then() callback.then() callback` (L43-L64) - Function
  - `src.modules.account.controllers.post-2fa-confirm.post2faConfirm.then() callback.then() callback.then() callback` (L57-L63) - Function
- `src/modules/account/controllers/post-2fa-disable.ts`
  - `src.modules.account.controllers.post-2fa-disable.post2faDisable` (L22-L58) - Class
  - `src.modules.account.controllers.post-2fa-disable.post2faDisable.then() callback` (L36-L55) - Function
  - `src.modules.account.controllers.post-2fa-disable.post2faDisable.then() callback.then() callback` (L39-L55) - Function
  - `src.modules.account.controllers.post-2fa-disable.post2faDisable.then() callback.then() callback.then() callback` (L52-L54) - Function
- `src/modules/account/controllers/post-2fa-method-send.ts`
  - `src.modules.account.controllers.post-2fa-method-send.post2faMethodSend` (L20-L33) - Class
  - `src.modules.account.controllers.post-2fa-method-send.post2faMethodSend.then() callback` (L28-L31) - Function
- `src/modules/account/controllers/post-account-export.ts`
  - `src.modules.account.controllers.post-account-export.postAccountExport` (L19-L31) - Class
  - `src.modules.account.controllers.post-account-export.postAccountExport.then() callback` (L24-L29) - Function
- `src/modules/account/controllers/post-email-change-confirm.ts`
  - `src.modules.account.controllers.post-email-change-confirm.postEmailChangeConfirm` (L26-L56) - Class
  - `src.modules.account.controllers.post-email-change-confirm.postEmailChangeConfirm.then() callback` (L38-L45) - Function
  - `src.modules.account.controllers.post-email-change-confirm.postEmailChangeConfirm.catch() callback` (L46-L55) - Function
- `src/modules/account/controllers/post-login-2fa-send.ts`
  - `src.modules.account.controllers.post-login-2fa-send.postLoginTwoFactorSend` (L23-L54) - Class
  - `src.modules.account.controllers.post-login-2fa-send.postLoginTwoFactorSend.then() callback` (L42-L49) - Function
  - `src.modules.account.controllers.post-login-2fa-send.postLoginTwoFactorSend.catch() callback` (L50-L53) - Function
- `src/modules/account/controllers/post-logout-everywhere.ts`
  - `src.modules.account.controllers.post-logout-everywhere.postLogoutEverywhere` (L19-L37) - Class
  - `src.modules.account.controllers.post-logout-everywhere.postLogoutEverywhere.then() callback` (L22-L35) - Function
- `src/modules/account/controllers/post-oauth-link-start.ts`
  - `src.modules.account.controllers.post-oauth-link-start.postOAuthLinkStart` (L37-L66) - Class
  - `src.modules.account.controllers.post-oauth-link-start.postOAuthLinkStart.then() callback` (L46-L64) - Function
- `src/modules/account/controllers/post-password-check.ts`
  - `src.modules.account.controllers.post-password-check.postPasswordCheck` (L16-L25) - Class
  - `src.modules.account.controllers.post-password-check.postPasswordCheck.then() callback` (L21-L23) - Function
- `src/modules/account/controllers/post-reauth.ts`
  - `src.modules.account.controllers.post-reauth.postReauth` (L25-L65) - Class
  - `src.modules.account.controllers.post-reauth.postReauth.then() callback` (L40-L60) - Function
  - `src.modules.account.controllers.post-reauth.postReauth.then() callback.then() callback` (L55-L58) - Function
  - `src.modules.account.controllers.post-reauth.postReauth.catch() callback` (L61-L64) - Function
- `src/modules/account/controllers/post-verify-confirm.ts`
  - `src.modules.account.controllers.post-verify-confirm.postVerifyConfirm` (L21-L45) - Class
  - `src.modules.account.controllers.post-verify-confirm.postVerifyConfirm.then() callback` (L33-L40) - Function
  - `src.modules.account.controllers.post-verify-confirm.postVerifyConfirm.catch() callback` (L41-L44) - Function
- `src/modules/account/controllers/post-verify-request.ts`
  - `src.modules.account.controllers.post-verify-request.postVerifyRequest` (L18-L29) - Class
  - `src.modules.account.controllers.post-verify-request.postVerifyRequest.then() callback` (L24-L27) - Function
- `src/modules/account/oauth/providers/github.ts`
  - `src.modules.account.oauth.providers.github.githubOAuthProvider` (L101-L130) - Class
  - `src.modules.account.oauth.providers.github.githubOAuthProvider.authorizeUrl` (L109-L115) - Method
  - `src.modules.account.oauth.providers.github.githubOAuthProvider.exchangeCode` (L117-L129) - Method
  - `src.modules.account.oauth.providers.github.exchangeCode.then() callback` (L119-L127) - Function
  - `src.modules.account.oauth.providers.github.exchangeCode.then() callback.then() callback` (L123-L123) - Function
  - `src.modules.account.oauth.providers.github.githubOAuthProvider.exchangeCode.then() callback.then() callback` (L124-L125) - Function
  - `src.modules.account.oauth.providers.github.githubOAuthProvider.exchangeCode.then() callback` (L129-L129) - Function
- `src/modules/account/oauth/providers/google.ts`
  - `src.modules.account.oauth.providers.google.googleOAuthProvider` (L63-L82) - Class
  - `src.modules.account.oauth.providers.google.googleOAuthProvider.authorizeUrl` (L70-L76) - Method
  - `src.modules.account.oauth.providers.google.googleOAuthProvider.exchangeCode` (L78-L81) - Method
  - `src.modules.account.oauth.providers.google.googleOAuthProvider.exchangeCode.then() callback` (L79-L80) - Function
- `src/modules/account/oauth/providers/port.ts`
  - `src.modules.account.oauth.providers.port.OAuthIdentity` (L13-L27) - Interface
  - `src.modules.account.oauth.providers.port.OAuthExpectation` (L30-L38) - Interface
  - `src.modules.account.oauth.providers.port.OAuthProvider` (L41-L69) - Interface
  - `src.modules.account.oauth.providers.port.OAuthProvider.authorizeUrl` (L55-L55) - Method
  - `src.modules.account.oauth.providers.port.OAuthProvider.exchangeCode` (L68-L68) - Method

### Account Lifecycle Controller Surface
The HTTP-facing controllers for the account module's full lifecycle operations: account deletion and restore, email-change (request/resend/undo/cancel), OAuth link management (delete link), 2FA management (setup, backup codes, method removal), reauth-methods listing, and account data export. These controllers are the write and query endpoints that the scenario harness exercises after the credential-resolution layer has authenticated the request. They delegate to the domain services in Group 3 and return contract-shaped responses.

**Related Classes/Methods**:

- `src.modules.account.controllers.delete-account.deleteAccount`:22-50
- `src.modules.account.controllers.post-2fa-setup.post2faSetup`:22-42
- `src.modules.account.controllers.post-email-change-resend.postPendingEmailResend`:18-29
- `src.modules.account.controllers.get-account-export.getAccountExportStatus`:22-34
- `src.modules.account.controllers.post-account-restore.postAccountRestore`:20-38

**Source Files:**

- `src/modules/account/controllers/delete-account.ts`
  - `src.modules.account.controllers.delete-account.deleteAccount` (L22-L50) - Class
  - `src.modules.account.controllers.delete-account.deleteAccount.then() callback` (L28-L48) - Function
  - `src.modules.account.controllers.delete-account.deleteAccount.then() callback.then() callback` (L37-L47) - Function
- `src/modules/account/controllers/delete-email-change.ts`
  - `src.modules.account.controllers.delete-email-change.cancelPendingEmail` (L19-L29) - Class
  - `src.modules.account.controllers.delete-email-change.cancelPendingEmail.then() callback` (L24-L27) - Function
- `src/modules/account/controllers/delete-oauth-link.ts`
  - `src.modules.account.controllers.delete-oauth-link.deleteOAuthLink` (L22-L40) - Class
  - `src.modules.account.controllers.delete-oauth-link.deleteOAuthLink.then() callback` (L29-L39) - Function
  - `src.modules.account.controllers.delete-oauth-link.deleteOAuthLink.then() callback.then() callback` (L36-L37) - Function
- `src/modules/account/controllers/get-account-export.ts`
  - `src.modules.account.controllers.get-account-export.getAccountExportStatus` (L22-L34) - Class
  - `src.modules.account.controllers.get-account-export.getAccountExportStatus.then() callback` (L27-L32) - Function
- `src/modules/account/controllers/get-account.ts`
  - `src.modules.account.controllers.get-account.getAccount` (L21-L50) - Class
  - `src.modules.account.controllers.get-account.getAccount.then() callback` (L29-L48) - Function
  - `src.modules.account.controllers.get-account.getAccount.then() callback.then() callback` (L45-L46) - Function
- `src/modules/account/controllers/get-reauth-methods.ts`
  - `src.modules.account.controllers.get-reauth-methods.getReauthMethods` (L17-L27) - Class
  - `src.modules.account.controllers.get-reauth-methods.getReauthMethods.then() callback` (L22-L25) - Function
- `src/modules/account/controllers/post-2fa-backup-codes.ts`
  - `src.modules.account.controllers.post-2fa-backup-codes.post2faBackupCodes` (L20-L44) - Class
  - `src.modules.account.controllers.post-2fa-backup-codes.post2faBackupCodes.then() callback` (L34-L42) - Function
- `src/modules/account/controllers/post-2fa-method-remove.ts`
  - `src.modules.account.controllers.post-2fa-method-remove.post2faMethodRemove` (L23-L63) - Class
  - `src.modules.account.controllers.post-2fa-method-remove.post2faMethodRemove.then() callback` (L41-L60) - Function
  - `src.modules.account.controllers.post-2fa-method-remove.post2faMethodRemove.then() callback.then() callback` (L44-L60) - Function
  - `src.modules.account.controllers.post-2fa-method-remove.post2faMethodRemove.then() callback.then() callback.then() callback` (L57-L59) - Function
- `src/modules/account/controllers/post-2fa-setup.ts`
  - `src.modules.account.controllers.post-2fa-setup.post2faSetup` (L22-L42) - Class
  - `src.modules.account.controllers.post-2fa-setup.post2faSetup.then() callback` (L34-L40) - Function
- `src/modules/account/controllers/post-account-restore.ts`
  - `src.modules.account.controllers.post-account-restore.postAccountRestore` (L20-L38) - Class
  - `src.modules.account.controllers.post-account-restore.postAccountRestore.then() callback` (L29-L33) - Function
  - `src.modules.account.controllers.post-account-restore.postAccountRestore.catch() callback` (L34-L37) - Function
- `src/modules/account/controllers/post-email-change-resend.ts`
  - `src.modules.account.controllers.post-email-change-resend.postPendingEmailResend` (L18-L29) - Class
  - `src.modules.account.controllers.post-email-change-resend.postPendingEmailResend.then() callback` (L24-L27) - Function
- `src/modules/account/controllers/post-email-change-undo.ts`
  - `src.modules.account.controllers.post-email-change-undo.postEmailChangeUndo` (L22-L48) - Class
  - `src.modules.account.controllers.post-email-change-undo.postEmailChangeUndo.then() callback` (L35-L42) - Function
  - `src.modules.account.controllers.post-email-change-undo.postEmailChangeUndo.catch() callback` (L43-L47) - Function
- `src/modules/account/controllers/post-email-change.ts`
  - `src.modules.account.controllers.post-email-change.postEmailChange` (L21-L39) - Class
  - `src.modules.account.controllers.post-email-change.postEmailChange.then() callback` (L30-L37) - Function
  - `src.modules.account.controllers.post-email-change.postEmailChange.then() callback.then() callback` (L34-L35) - Function
- `src/modules/account/controllers/post-login-2fa.ts`
  - `src.modules.account.controllers.post-login-2fa.postLoginTwoFactor` (L36-L109) - Class
  - `src.modules.account.controllers.post-login-2fa.postLoginTwoFactor.then() callback` (L61-L104) - Function
  - `src.modules.account.controllers.post-login-2fa.then() callback.then() callback` (L75-L79) - Function
  - `src.modules.account.controllers.post-login-2fa.postLoginTwoFactor.then() callback.then() callback` (L88-L102) - Function
  - `src.modules.account.controllers.post-login-2fa.then() callback.then() callback.then() callback` (L95-L95) - Function
  - `src.modules.account.controllers.post-login-2fa.postLoginTwoFactor.then() callback.then() callback.then() callback` (L96-L102) - Function
  - `src.modules.account.controllers.post-login-2fa.postLoginTwoFactor.catch() callback` (L105-L108) - Function
- `src/modules/account/controllers/post-login-restore.ts`
  - `src.modules.account.controllers.post-login-restore.postLoginRestore` (L31-L71) - Class
  - `src.modules.account.controllers.post-login-restore.postLoginRestore.then() callback` (L47-L67) - Function
  - `src.modules.account.controllers.post-login-restore.postLoginRestore.then() callback.then() callback` (L58-L65) - Function
  - `src.modules.account.controllers.post-login-restore.then() callback.then() callback.then() callback` (L60-L60) - Function
  - `src.modules.account.controllers.post-login-restore.postLoginRestore.then() callback.then() callback.then() callback` (L61-L65) - Function
  - `src.modules.account.controllers.post-login-restore.postLoginRestore.catch() callback` (L68-L70) - Function
- `src/modules/account/controllers/post-login.ts`
  - `src.modules.account.controllers.post-login.postLogin` (L37-L141) - Class
  - `src.modules.account.controllers.post-login.postLogin.then() callback` (L84-L133) - Function
  - `src.modules.account.controllers.post-login.then() callback.then() callback` (L99-L101) - Function
  - `src.modules.account.controllers.post-login.postLogin.then() callback.then() callback` (L121-L131) - Function
  - `src.modules.account.controllers.post-login.then() callback.then() callback.then() callback` (L123-L123) - Function
  - `src.modules.account.controllers.post-login.postLogin.then() callback.then() callback.then() callback` (L124-L131) - Function
  - `src.modules.account.controllers.post-login.postLogin.catch() callback` (L134-L140) - Function
- `src/modules/account/controllers/post-logout.ts`
  - `src.modules.account.controllers.post-logout.postLogout` (L20-L31) - Class
  - `src.modules.account.controllers.post-logout.postLogout.then() callback` (L25-L29) - Function
- `src/modules/account/controllers/post-password-change.ts`
  - `src.modules.account.controllers.post-password-change.postPasswordChange` (L26-L97) - Class
  - `src.modules.account.controllers.post-password-change.then() callback` (L50-L59) - Function
  - `src.modules.account.controllers.post-password-change.then() callback.then() callback` (L59-L59) - Function
  - `src.modules.account.controllers.post-password-change.postPasswordChange.then() callback` (L61-L92) - Function
  - `src.modules.account.controllers.post-password-change.postPasswordChange.then() callback.then() callback` (L75-L78) - Function
  - `src.modules.account.controllers.post-password-change.postPasswordChange.then() callback.catch() callback` (L79-L91) - Function
  - `src.modules.account.controllers.post-password-change.postPasswordChange.catch() callback` (L93-L96) - Function
- `src/modules/account/controllers/post-reauth-method-send.ts`
  - `src.modules.account.controllers.post-reauth-method-send.postReauthMethodSend` (L20-L33) - Class
  - `src.modules.account.controllers.post-reauth-method-send.postReauthMethodSend.then() callback` (L28-L31) - Function
- `src/modules/account/controllers/post-reset-confirm.ts`
  - `src.modules.account.controllers.post-reset-confirm.postResetConfirm` (L21-L57) - Class
  - `src.modules.account.controllers.post-reset-confirm.postResetConfirm.then() callback` (L43-L52) - Function
  - `src.modules.account.controllers.post-reset-confirm.postResetConfirm.catch() callback` (L53-L56) - Function
- `src/modules/account/controllers/post-signup.ts`
  - `src.modules.account.controllers.post-signup.postSignup` (L31-L129) - Class
  - `src.modules.account.controllers.post-signup.postSignup.then() callback` (L55-L124) - Function
  - `src.modules.account.controllers.post-signup.postSignup.then() callback.catch() callback` (L96-L102) - Function
  - `src.modules.account.controllers.post-signup.postSignup.then() callback.then() callback` (L116-L123) - Function
  - `src.modules.account.controllers.post-signup.postSignup.catch() callback` (L125-L128) - Function
- `src/modules/account/services/deletion-sign-in.ts`
  - `src.modules.account.services.deletion-sign-in.buildDeletionPending` (L34-L46) - Class
  - `src.modules.account.services.deletion-sign-in.buildDeletionPending.then() callback` (L39-L45) - Function
- `src/modules/account/session/account-view.ts`
  - `src.modules.account.session.account-view.accountViewOf` (L184-L197) - Class
  - `src.modules.account.session.account-view.accountViewOf.accountViews.map() callback` (L188-L188) - Function
  - `src.modules.account.session.account-view.accountViewOf.then() callback` (L188-L197) - Function
  - `src.modules.account.session.account-view.withAccountView` (L219-L231) - Class
  - `src.modules.account.session.account-view.withAccountView.then() callback` (L227-L230) - Function
  - `src.modules.account.session.account-view.withAccountView.then() callback.then() callback` (L229-L229) - Function
- `src/modules/account/session/login-observability.ts`
  - `src.modules.account.session.login-observability.recordLoginSuccess` (L55-L86) - Class
  - `src.modules.account.session.login-observability.recordLoginSuccess.then() callback` (L63-L86) - Function
- `src/modules/account/session/mint-guard.ts`
  - `src.modules.account.session.mint-guard.SecondFactorRequiredError` (L20-L26) - Class
  - `src.modules.account.session.mint-guard.SecondFactorRequiredError.constructor` (L22-L25) - Constructor

### Account Domain Services & Session Persistence
The domain-logic and persistence layer of the account module: the repository (session rotation via supersedeSession, verification-token queries), the OAuth service (identity resolution with six distinct refusal errors enforcing NIST SP 800-63C-4 linking rules), the logout service (session revocation by family, current-session logout, logout-everywhere with epoch bump), the sessions service (listing, export, erasure), and the two-factor enrollment service (method management, backup codes, staff-role-gated authenticator removal with outbox announcement). This is the layer that the controllers in Group 2 delegate to and that the harness in Group 1 ultimately exercises through the credential-resolution ports.

**Related Classes/Methods**:

- `src.modules.account.repository.supersedeSession`:184-201
- `src.modules.account.services.oauth.OAuthAccountExistsError`:87-95
- `src.modules.account.services.logout.sessionRevoke`:59-75

**Source Files:**

- `src/modules/account/repository.ts`
  - `src.modules.account.repository.supersedeSession` (L184-L201) - Class
  - `src.modules.account.repository.supersedeSession.then() callback` (L201-L201) - Function
  - `src.modules.account.repository.sessionFamilyActivity.then() callback.stamps.rows.flatMap() callback` (L371-L372) - Function
  - `src.modules.account.repository.sessionFamilyActivity.then() callback.stamps` (L371-L373) - Class
  - `src.modules.account.repository.userIdsWithLiveVerificationToken` (L615-L622) - Class
  - `src.modules.account.repository.userIdsWithLiveVerificationToken.then() callback` (L622-L622) - Function
- `src/modules/account/services/logout.ts`
  - `src.modules.account.services.logout.isOwnFamily` (L36-L48) - Class
  - `src.modules.account.services.logout.isOwnFamily.then() callback` (L45-L46) - Function
  - `src.modules.account.services.logout.sessionRevoke` (L59-L75) - Class
  - `src.modules.account.services.logout.sessionRevoke.then() callback` (L66-L74) - Function
  - `src.modules.account.services.logout.sessionRevoke.then() callback.then() callback` (L67-L74) - Function
- `src/modules/account/services/oauth.ts`
  - `src.modules.account.services.oauth.OAuthEmailUnverifiedError` (L38-L44) - Class
  - `src.modules.account.services.oauth.OAuthEmailUnverifiedError.constructor` (L40-L43) - Constructor
  - `src.modules.account.services.oauth.OAuthAccountUnverifiedError` (L57-L63) - Class
  - `src.modules.account.services.oauth.OAuthAccountUnverifiedError.constructor` (L59-L62) - Constructor
  - `src.modules.account.services.oauth.OAuthAccountUnavailableError` (L71-L77) - Class
  - `src.modules.account.services.oauth.OAuthAccountUnavailableError.constructor` (L73-L76) - Constructor
  - `src.modules.account.services.oauth.OAuthAccountExistsError` (L87-L95) - Class
  - `src.modules.account.services.oauth.OAuthAccountExistsError.constructor` (L89-L94) - Constructor
  - `src.modules.account.services.oauth.OAuthIdentityTakenError` (L102-L108) - Class
  - `src.modules.account.services.oauth.OAuthIdentityTakenError.constructor` (L104-L107) - Constructor
  - `src.modules.account.services.oauth.OAuthLinkExpiredError` (L114-L120) - Class
  - `src.modules.account.services.oauth.OAuthLinkExpiredError.constructor` (L116-L119) - Constructor
  - `src.modules.account.services.oauth.linkProviderToSignedInAccount` (L183-L237) - Class
  - `src.modules.account.services.oauth.linkProviderToSignedInAccount.then() callback` (L194-L237) - Function
  - `src.modules.account.services.oauth.then() callback.then() callback` (L205-L222) - Function
  - `src.modules.account.services.oauth.linkProviderToSignedInAccount.then() callback.then() callback.spendThen() callback` (L208-L213) - Function
  - `src.modules.account.services.oauth.linkProviderToSignedInAccount.then() callback.then() callback.catch() callback` (L214-L221) - Function
  - `src.modules.account.services.oauth.linkProviderToSignedInAccount.then() callback.then() callback` (L223-L236) - Function
  - `src.modules.account.services.oauth.linkProviderToSignedInAccount.then() callback.then() callback.then() callback` (L232-L235) - Function
  - `src.modules.account.services.oauth.loginOrCreateFromOAuth` (L362-L420) - Class
  - `src.modules.account.services.oauth.loginOrCreateFromOAuth.then() callback` (L376-L420) - Function
  - `src.modules.account.services.oauth.loginOrCreateFromOAuth.then() callback.then() callback` (L391-L419) - Function
  - `src.modules.account.services.oauth.loginOrCreateFromOAuth.then() callback.then() callback.then() callback` (L406-L409) - Function
- `src/modules/account/services/sessions.ts`
  - `src.modules.account.services.sessions.sessionGet` (L38-L43) - Class
  - `src.modules.account.services.sessions.sessionGet.then() callback` (L43-L43) - Function
  - `src.modules.account.services.sessions.sessionGet.then() callback.rows.find() callback` (L43-L43) - Function
- `src/modules/account/services/two-factor-enrollment.ts`
  - `src.modules.account.services.two-factor-enrollment.entryFor.existing` (L67-L67) - Class
  - `src.modules.account.services.two-factor-enrollment.entryFor.existing.user.twoFactorMethods.find() callback` (L67-L67) - Function
  - `src.modules.account.services.two-factor-enrollment.announceInTransaction() callback` (L111-L121) - Function
  - `src.modules.account.services.two-factor-enrollment.announceInTransaction() callback.then() callback` (L115-L115) - Function
  - `src.modules.account.services.two-factor-enrollment.outcome.withOwnAccount() callback.then() callback` (L337-L340) - Function
  - `src.modules.account.services.two-factor-enrollment.outcome.withVerifiedCode() callback` (L558-L561) - Function
  - `src.modules.account.services.two-factor-enrollment.outcome.withVerifiedCode() callback.then() callback` (L574-L574) - Function
