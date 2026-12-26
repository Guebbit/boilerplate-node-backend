---
source: src/modules/account/services/oauth.ts
source_sha256: 530213ae9d00c317623836f26d08bd7f50d79a50fc05effb23bbcde068b728e4
context_sha256: 3bb5eb21d878200f067d03d185b2f6bb1fb4ff11d7bc3d7b2141daf55c02f7d2
generated_at: 2026-12-24T23:59:24.830276+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/oauth.ts

## Purpose
Service layer for OAuth login/signup and provider linking. It sits above the `../oauth/` provider mechanics, which know nothing about `UserDocument`, audit or analytics. An already-linked identity logs in. An email matching an existing account is refused, because linking needs a signed-in session. Anything else signs up a new password-less user. Connecting a provider to a signed-in account is a separate two-step flow: `startOAuthLink`, then `linkProviderToSignedInAccount`.

## Key elements
- **Error classes.** The callback controller maps each one to a redirect error code.
  - `OAuthEmailUnverifiedError`: the provider does not claim the email as verified, but it matches an existing account. This blocks takeover through an OAuth app registered under a victim's address.
  - `OAuthAccountUnverifiedError`: the existing account never proved its own address. This blocks pre-account-takeover. The way in is a password reset, which marks the address verified.
  - `OAuthAccountUnavailableError`: the matched account is banned or soft-deleted. The controller answers it as `provider_error`.
  - `OAuthAccountExistsError`: the email matches a verified account, but nobody is signed in. It maps to `?error=account_exists` and cites NIST SP 800-63C-4 §3.8.1.
  - `OAuthIdentityTakenError`: another account already holds the identity (`users_oauth_identity` is unique). It maps to `already_linked`.
  - `OAuthLinkExpiredError`: the link token is missing, spent or expired. It maps to `link_expired`.
- `notifySignInMethod` (internal): a fire-and-forget email telling the account holder that a sign-in provider was connected or removed. A failure to queue it is logged as a warning and does not become an error.
- `startOAuthLink(userId)`: issues a short-lived `oauth-link` token (`OAUTH_LINK_TOKEN_TYPE`, `OAUTH_LINK_TTL_MS`). The caller sets it as a cookie beside the state and verifier.
- `linkProviderToSignedInAccount(linkToken, sessionUserId, provider, identity, context)`: completes the connection and returns the `UserDocument`. It is marked `@internal`, so only the callback controller may use it, and it stays off `accountService`.
  - **Refusals.** All of them happen before the token is spent. They are:
    - a missing or invalid token
    - a browser session that does not match the token's account (both of these raise `OAuthLinkExpiredError`)
    - an account that may not authenticate
    - an identity held by another account
  - **Link and spend.** The link and the token spend commit together, through `spendThen`. `loadCurrentAccount` runs first with the session epoch.
  - **Error mapping.** `StaleProofError` becomes `OAuthLinkExpiredError`. A duplicate-key error becomes `OAuthIdentityTakenError`.
  - **After the link.** A successful link is audited as `AUTH_OAUTH_LINKED` through `recordAccountAudit`, and the owner is mailed. A twin request that wins the spend results in `OAuthLinkExpiredError`. An account that already holds the provider returns unchanged with nothing recorded.

## Relationships
- **`src/modules/account/oauth/providers/port.ts`**: supplies the `OAuthIdentity` type.
- **`src/modules/account/controllers/get-oauth-callback.ts`**: consumes the error classes and `linkProviderToSignedInAccount`, translating the errors into redirects.
- **`src/modules/account/audit.ts` and `src/modules/account/analytics.ts`**: `accountAuditActions` and `accountAnalyticsEvents`, used with `recordAudit`, `emitAnalyticsEvent` and `buildAnalyticsBase` from `@infrastructure/observability`.
- **`src/modules/account/emails.ts`**: `signInMethodChangedEmail`, `greetableName` and `recipientLocale` build the notice.
- **`src/modules/account/consent-record.ts`**: provides `termsAcceptance`.
- **`@infrastructure/*`**:
  - `logger` and `getCurrentLocale` from the i18n module.
  - `imageStore` and `rehostRemoteImage`, for images.
  - `withTransaction`, from `runtime/database`.
  - `isDuplicateKey`, from `persistence/mongo-errors`.
- **Sibling modules**: `./caller`, `./mail`, `./tokens`, `../session/mint-guard` and `../token-types`.
- **`@modules/users`**: `accountUserService` for identity lookup and linking, plus `isAuthenticatable` and `isRestorable`.

## Notes
- Linking never happens by email match alone. An email match without a signed-in session is refused.
- The session check exists because the link token rides a cookie, and a planted cookie could otherwise link a victim's provider identity to the account that minted it.
- A session mismatch is reported as `link_expired` rather than a new reason code, because the frontend has one message for expiry and a new code would be a contract change.
