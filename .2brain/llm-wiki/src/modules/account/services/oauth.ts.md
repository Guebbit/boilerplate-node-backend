---
source: src/modules/account/services/oauth.ts
source_sha256: 6a508222ffe8cfd49aa5fb061470670645d7af4f67149188a5a2ba515b88b6c1
context_sha256: 3bb5eb21d878200f067d03d185b2f6bb1fb4ff11d7bc3d7b2141daf55c02f7d2
generated_at: 2026-12-29T06:22:48.014421+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/oauth.ts

## Purpose
OAuth login/signup layer for the account module. It is the OAuth counterpart to `login` and `signup`, and it sits one layer above the provider mechanics in `../oauth/`. Those provider files know nothing about `UserDocument`, audit or analytics. Per the module doc, the sign-in flow has three outcomes: an already-linked identity logs in, an email matching an existing account is refused (linking needs a signed-in session), and anything else signs up a fresh, password-less user. The file also holds the two-step flow for connecting a provider to a signed-in account.

## Key elements
- **`OAuthEmailUnverifiedError`**: the provider's email matches an existing account, but the provider does not claim that email as verified. This blocks takeover by someone who registers an OAuth app under a victim's address. The callback maps it to `?error=email_unverified`.
- **`OAuthAccountUnverifiedError`**: the email matches an existing account that never proved its own address. This blocks pre-account-takeover by a squatter. The victim's route in is the password reset (`password-reset.ts#completePasswordReset`). The callback maps it to `?error=account_unverified`.
- **`OAuthAccountUnavailableError`**: the matched account may not authenticate (banned or soft-deleted). It is refused before anything is written. The callback answers `provider_error`, so nothing about the account's state leaks.
- **`OAuthAccountExistsError`**: the email matches a verified existing account, but nobody is signed in to it. NIST SP 800-63C-4 §3.8.1 requires an authenticated session for linking. It is also thrown when an account keeps the address reserved for its undo link. The callback maps it to `?error=account_exists`.
- **`OAuthIdentityTakenError`**: the provider identity already belongs to another account (`users_oauth_identity` is unique). The callback maps it to `?error=already_linked`.
- **`OAuthLinkExpiredError`**: the link token is missing, spent or expired, or the session does not match. The callback maps it to `?error=link_expired`.
- **`notifySignInMethod`** (internal): fire-and-forget email to the account holder that a sign-in provider was connected or removed. It uses `sendAccountMail` and `signInMethodChangedEmail`. Queue failures are only logged as warnings.
- **`startOAuthLink(userId)`**: issues a short-lived `oauth-link` token (`OAUTH_LINK_TOKEN_TYPE`, `OAUTH_LINK_TTL_MS`) for the signed-in account. The caller sets it as a cookie.
- **`linkProviderToSignedInAccount(linkToken, sessionUserId, provider, identity, context)`**: redeems the token and links the identity to the account that started the flow, whatever the identity's email says. The steps are:
  - It finds the live token.
  - It requires the current session user to match the token's user.
  - It requires the account to be authenticatable.
  - It refuses an identity that another account owns.
  - It then spends the token and links inside `spendThen`, so the spend and the link commit together or not at all.

  A `StaleProofError` becomes `OAuthLinkExpiredError`, and a duplicate-key error becomes `OAuthIdentityTakenError`. If the account already holds the provider, it stays connected with nothing new recorded. Otherwise the link is audited with `recordAccountAudit` and the owner is mailed (NIST SP 800-63C-4 §3.8). It is marked `@internal` and is not exposed on `accountService`.

The visible portion of the file ends partway through `linkProviderToSignedInAccount`. The imports (`withTransaction`, `rehostRemoteImage`, `imageStore`, `emitAnalyticsEvent`, `buildAnalyticsBase`, `termsAcceptance`, `isRestorable`, `auditRefusedWrite`) suggest further login/signup logic, but nothing else is shown here.

## Relationships
- **`../oauth/providers/port`**: supplies the `OAuthIdentity` type (including `providerId`) that the provider's token exchange resolves to.
- **`controllers/get-oauth-callback.ts`**: the only intended caller. It translates each error class into a redirect error code.
- **`@modules/users` and `accountUserService`**: provide `UserDocument` and `isAuthenticatable`. `accountUserService.findByOAuthIdentity` and `linkOAuthAccount` do the lookups and the link write.
- **`./tokens`, `./caller` and `../session/mint-guard`**: `issueToken`, `findLiveToken` and `spendThen` manage the link token. `loadCurrentAccount` and `recordAccountAudit` check the account and write audit rows. `StaleProofError` signals that the sessions ended.
- **`../emails` and `./mail`**: build the sign-in-method-changed notice (`signInMethodChangedEmail`, `recipientLocale`, `greetableName`) and queue it with `sendAccountMail`.
- **`@infrastructure/persistence/mongo-errors`**: `isDuplicateKey` detects the unique-index race on the identity.
- **`@infrastructure/adapters/logger`**: logs warnings when the notice mail cannot be queued.
- **Other imports**: `../audit` (`accountAuditActions`), `../analytics` (`accountAnalyticsEvents`), `../consent-record`, `@infrastructure/runtime/database`, `@infrastructure/adapters/image-store`, `@infrastructure/adapters/remote-image`, `@infrastructure/i18n` and `@infrastructure/observability/*` are imported. Their use falls outside the visible portion.

## Notes
- Every refusal in `linkProviderToSignedInAccount` happens before the token is spent, so a refused attempt leaves the token live.
- A session mismatch is deliberately reported as `OAuthLinkExpiredError`. The frontend has one message for that case, and a new reason code would change the contract.
- The token alone is not proof of identity, since it rides a cookie. The check against `sessionUserId` stops a planted cookie from linking a victim's provider identity to the attacker's account.
- Email-match linking during sign-in is refused on purpose. Connecting a provider requires an existing authenticated session.
