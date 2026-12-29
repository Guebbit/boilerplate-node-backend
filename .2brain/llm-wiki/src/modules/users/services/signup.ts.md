---
source: src/modules/users/services/signup.ts
source_sha256: 54b4a199df0690e8729806851be50bfd4b151032eaf51feb765e8d5f3f035308
context_sha256: d615a577e7e17913fe500cb29302223822e100c3ecb5e9d28fcf84cd2ac173bf
generated_at: 2026-12-29T06:37:30.146784+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/signup.ts

## Purpose
Account-creation service for the users module. It wraps `userRepository` with narrowly typed entry points for each way an account can come into existence (self-service signup, OAuth signup, an anti-automation decoy) and for linking or unlinking OAuth identities. The narrow field types are there so the compiler catches callers passing fields they shouldn't, such as `verifiedAt`.

## Key elements
- `SignupDecoyFields` / `buildSignupDecoy(data)`: builds a user document with `userRepository.build` and does not persist it. The anti-automation path returns it so a refused attempt looks like a real signup. The type excludes `verifiedAt`.
- `SelfServiceSignupFields` / `registerSelfService(data)`: calls `userRepository.create`. The type deliberately excludes `verifiedAt`, `active` and `oauthAccounts`. It grants no role, so the account is `unverified` until `verifiedAt` is set (computed, not stored).
- `OAuthSignupFields` / `registerFromOAuth(data)`: calls `userRepository.create`. The type includes `verifiedAt`, `active` and `oauthAccounts`, because the provider vouches for the identity. The account is a `customer` from its first request.
- `unlinkOAuthAccount(userId, provider, session)`: detaches a provider through the repository inside the caller's transaction. Resolves to `false` if the provider was never linked.
- `linkOAuthAccount(userId, account, session)`: attaches a federated identity through the repository inside the caller's transaction. Resolves to `false` if the account already holds that provider. The `account` parameter type is taken from `userRepository.linkOAuthAccount`'s second parameter.

## Relationships
- `../repository`: every function delegates to `userRepository` (`build`, `create`, `linkOAuthAccount`, `unlinkOAuthAccount`). This file adds no persistence logic of its own.
- `../model`: `UserDocument` is the source for all the `Pick<...>` field types.
- `friends/account.ts`: the `account` flows are the callers. Their own orchestration (anti-automation checks, duplicate-email pre-check, verification email) runs around these functions. `account` also verifies the provider's claim before `linkOAuthAccount` is called.

## Notes
- `registerSelfService` and `registerFromOAuth` have identical bodies. They are kept separate on purpose, so each field type narrows what its callers can pass.
- `registerSelfService` is not the admin-panel `create()` path, so it skips role assignment and admin audit/analytics.
- `linkOAuthAccount` does no verification of its own. It trusts the caller to have verified the provider's claim.
- Link and unlink take a `ClientSession`. The link transaction also deletes the link token, per the doc comment.
