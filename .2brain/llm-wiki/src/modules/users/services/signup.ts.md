---
source: src/modules/users/services/signup.ts
source_sha256: 25c32c8db92ee75fa85dc6a6b6e1c4aecb39933162cdc320e3ae11cee0e0246f
context_sha256: d615a577e7e17913fe500cb29302223822e100c3ecb5e9d28fcf84cd2ac173bf
generated_at: 2026-12-25T00:37:06.498185+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/signup.ts

## Purpose
Account-creation functions for the users module's `account` flows: self-service signup, OAuth-vouched signup, the anti-automation decoy, and linking or unlinking OAuth providers. Each function is a thin wrapper over `userRepository`. The file's value is in the narrowed field types, which let the compiler catch a caller passing the wrong fields to the wrong signup path.

## Key elements
- `buildSignupDecoy(data)` builds a user document through `userRepository.build` without persisting it. Signup's anti-automation path returns it, so a refused attempt looks like a real one. Its fields are typed by `SignupDecoyFields`.
- `registerSelfService(data)` creates a user via `userRepository.create` from `SelfServiceSignupFields`. That type excludes `verifiedAt`, `active` and `oauthAccounts`. The account stays `unverified` until `verifiedAt` is set, which is computed, not stored. It grants no role.
- `registerFromOAuth(data)` creates a user via `userRepository.create` from `OAuthSignupFields`. That type includes `verifiedAt`, `active` and `oauthAccounts`. The provider vouches for the identity, so the account is a `customer` from its first request.
- `unlinkOAuthAccount(userId, provider, session)` detaches a provider inside the caller's transaction. It returns `false` if the provider was never linked.
- `linkOAuthAccount(userId, account, session)` attaches a federated identity inside a transaction. It returns `false` if the account already holds that provider.
- `SignupDecoyFields`, `SelfServiceSignupFields` and `OAuthSignupFields` are `Pick<UserDocument, ...>` types. They restrict which fields each path may set.

## Relationships
- `src/modules/users/repository.ts` (`userRepository`): every function delegates to it (`build`, `create`, `unlinkOAuthAccount`, `linkOAuthAccount`). The link function's `account` parameter type is taken from the repository's `linkOAuthAccount` signature.
- `src/modules/users/model.ts`: supplies `UserDocument`, the source of all the `Pick` field types (imported as a type only).
- `src/modules/users/friends/account.ts`: the orchestrator for these flows. It runs the anti-automation checks, the duplicate-email pre-check and the verification email around these functions. It also verifies the provider's claim before `linkOAuthAccount` is called.

## Notes
- `registerSelfService` and `registerFromOAuth` have identical bodies. They are kept separate on purpose so the narrowed field types stay distinct.
- `linkOAuthAccount` does no verification itself. It relies on the caller having already checked the provider's claim.
- `registerSelfService` is not the admin-panel `create()` path. It involves no role assignment and no admin audit or analytics.
- `link` and `unlink` take a `ClientSession`. The link session also deletes the link token, so the caller owns the transaction.
