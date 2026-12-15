---
source: src/modules/account/services/oauth.ts
source_sha256: e1c9fab895b6807dbe626b44f297a48d676f664058fd3310fbe4406893c55fed
context_sha256: 7cbd476c05656a2dd894996cc63b318707b3ab9b9b9cbfa45e7c393f330b6fdf
generated_at: 2026-12-14T11:21:23.784784+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/oauth.ts

## Purpose
Service layer for OAuth login/signup and for connecting a provider to a signed-in account. It sits above the provider mechanics in `../oauth/`, which know nothing about `UserDocument`, audit or analytics. The file's header describes three outcomes: an already-linked identity logs in, an email matching an existing account is refused (linking needs a signed-in session), and anything else signs up a new password-less user. Connecting a provider to a signed-in account is a separate two-step flow.

## Key elements
- **`OAuthEmailUnverifiedError`**: the provider's email matches an existing account, but the provider doesn't claim that email as verified. Refused to block takeover.
- **`OAuthAccountUnverifiedError`**: the existing account never proved its own address. Refused to block pre-account-takeover. The way out is a password reset (`password-reset.ts#completePasswordReset`).
- **`OAuthAccountUnavailableError`**: the matched account is banned or soft-deleted. The callback reports it as `provider_error`.
- **`OAuthAccountExistsError`**: the email matches a verified account, but nobody is signed in to it. This follows NIST SP 800-63C-4 §3.8.1. The callback reports it as `account_exists`.
- **`OAuthIdentityTakenError`**: the provider identity already belongs to another account (`users_oauth_identity` is unique). The callback reports it as `already_linked`.
- **`OAuthLinkExpiredError`**: the link token is missing, spent or expired. The callback reports it as `link_expired`.
- **`notifySignInMethod`** (internal): fire-and-forget email telling the owner a sign-in provider was connected or removed. A queueing failure is logged as a warning and never surfaced.
- **`startOAuthLink(userId)`**: issues a short-lived `oauth-link` token (`OAUTH_LINK_TTL_MS`) and returns the plaintext. The caller sets it as a cookie beside the state and verifier.
- **`linkProviderToSignedInAccount(linkToken, sessionUserId, provider, identity, context)`**: finishes the connect flow.
  - It finds the live token, then requires `sessionUserId` to match the token's user. A mismatch is reported as expired.
  - It requires the account to be authenticatable, and refuses an identity held by another account.
  - It then spends the token and links the identity in one `spendThen` transaction.
  - A duplicate-key error on the write is mapped to `OAuthIdentityTakenError`.
  - A lost spend (`undefined`) is treated as expired.
  - If the link is new, it records an `AUTH_OAUTH_LINKED` audit and sends the owner a notification email. If the account already held the provider, nothing new is recorded.
  - It returns the `UserDocument`.
- A helper for normalizing blank provider claims is declared at the end of the visible content. Its body is not shown.

## Relationships
- **`../oauth/providers/port`**: supplies the `OAuthIdentity` type (including `providerId`) that the callback has already exchanged.
- **`./caller`**: `recordAccountAudit` writes the link audit row. `../audit` supplies `accountAuditActions`.
- **`@infrastructure/observability/audit`, `@infrastructure/observability/analytics`, `../analytics`**: imported for audit and analytics emission (`recordAudit`, `emitAnalyticsEvent`, `buildAnalyticsBase`, `accountAnalyticsEvents`). The visible code doesn't use them.
- **`../emails`**: `signInMethodChangedEmail`, `greetableName` and `recipientLocale` build the notification. `./mail` (`sendAccountMail`) queues it.
- **`./tokens`** and **`../token-types`**: `issueToken`, `findLiveToken` and `spendThen` manage the link token. The token type and TTL constants come from `token-types`.
- **`@modules/users`** and **`@modules/users/friends/account`**: `accountUserService` provides `findByOAuthIdentity` and `linkOAuthAccount`. `isAuthenticatable` and `isRestorable` come from `@modules/users`.
- **`@infrastructure/persistence/mongo-errors`**: `isDuplicateKey` detects the unique-index race.
- **`@infrastructure/adapters/logger`**: logs the failed notification.
- **`@infrastructure/i18n`**, **`image-store`**, **`remote-image`**, **`../consent-record`**: imported for the signup path (locale, avatar rehosting, terms acceptance). That code is not in the visible portion.
- **`controllers/get-oauth-callback`**: translates the error classes into `?error=` redirects, and is the only caller allowed to use `linkProviderToSignedInAccount`.

## Notes
- `linkProviderToSignedInAccount` is marked `@internal`. It trusts an identity the callback has already exchanged, so it is kept off `accountService`.
- The link token alone is not proof of identity. It rides a cookie, so the browser's current session must also match the token's owner.
- Every refusal happens before the token spend. A refused attempt therefore leaves the token live, and the link and the spend commit together or not at all.
- Session mismatch and expiry share one error and one frontend message, so no new reason code was added to the contract.
- Several errors are deliberately vague towards the caller. For example, `OAuthAccountUnavailableError` is surfaced as `provider_error` so the caller learns nothing about the account's state.
