---
source: src/modules/users/services/signup.ts
source_sha256: 6e78c76d306af5373e58a57e6850be1ebd57cfd7c47401529cebaa874c920db5
context_sha256: d615a577e7e17913fe500cb29302223822e100c3ecb5e9d28fcf84cd2ac173bf
generated_at: 2026-12-14T12:25:21.476796+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/signup.ts

## Purpose
Account-creation entry points for the users module. Each function is a thin wrapper over `userRepository`. The file exists to give each signup flow (self-service, OAuth, anti-automation decoy, OAuth link/unlink) its own narrowly typed field set, so a caller can't pass fields that flow shouldn't set.

## Key elements
- `SignupDecoyFields` / `buildSignupDecoy(data)`: builds a user document through `userRepository.build` without persisting it. Signup's anti-automation path returns it, so a refused attempt looks like a real one.
- `SelfServiceSignupFields` / `registerSelfService(data)`: creates a user via `userRepository.create`. The field set excludes `verifiedAt`, `active` and `oauthAccounts`. The account stays `unverified` until `verifiedAt` is set, which is computed rather than stored.
- `OAuthSignupFields` / `registerFromOAuth(data)`: creates a user via `userRepository.create`. The field set includes `verifiedAt`, `active` and `oauthAccounts`, because the provider vouches for the identity. The account is a `customer` from its first request.
- `unlinkOAuthAccount(userId, provider)`: calls `userRepository.unlinkOAuthAccount`. Resolves to a boolean saying whether a link was removed. It is `false` when the provider was never linked.
- `linkOAuthAccount(userId, account, session)`: calls `userRepository.linkOAuthAccount` inside the caller's `ClientSession`. Resolves to `false` when the account already holds that provider.

## Relationships
- `src/modules/users/repository.ts`: every function delegates to `userRepository` (`build`, `create`, `linkOAuthAccount`, `unlinkOAuthAccount`). This file adds no persistence logic of its own.
- `src/modules/users/model.ts`: `UserDocument` is the source of every `Pick<...>` field type. Only the type is imported.
- `src/modules/users/friends/account.ts`: the orchestration layer these functions serve. It runs the anti-automation checks, the duplicate-email pre-check and the verification email around them. It also verifies the provider's claim before calling `linkOAuthAccount`.

## Notes
- `registerSelfService` and `registerFromOAuth` have identical bodies. They are kept separate on purpose, so the compiler rejects a caller that passes the wrong field set.
- These functions are not the admin-panel `create()` path. That path handles role assignment and admin audit/analytics, and these don't.
- `linkOAuthAccount` does no verification itself and relies on the caller having verified the provider's claim. The `session` is the transaction that also deletes the link token.
