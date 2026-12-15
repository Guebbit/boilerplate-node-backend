---
source: src/modules/users/services/lookups.ts
source_sha256: 50d7c701a87365cf35aadf0aba8827f812470d96146cffc030a3222349db7b38
context_sha256: e29424f15907571204793518e687e1909c6fb506459c8677c6ff506c8643d256
generated_at: 2026-12-14T12:23:09.325062+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/lookups.ts

## Purpose
The read side of the `account` end of the users shared kernel. It exposes named, question-oriented lookups over `userRepository` for the User document that `account` authenticates, resets, links to OAuth, and protects with 2FA. Each export is a thin pass-through. Write operations are deliberately not exposed here as raw `save`/`build`/`create` or arbitrary-filter handles, so a sibling module can't reuse them for other purposes.

## Key elements
- `findAuthenticatableById(id)`: finds an account by id. The query already excludes inactive and soft-deleted accounts.
- `findByIdWithCredentials(id, session?)`: returns the hydrated document with every `select: false` field loaded (password, tokens, 2FA). With a `ClientSession`, the read joins that transaction.
- `findForLogin(email)`: finds the account attempting an email/password login, including the password hash. It calls `userRepository.findForSignInByEmail(email, new Date())`.
- `findByOAuthIdentity(provider, providerId)`: finds the account already linked to a federated identity, with `select: false` fields included so the caller can build a 2FA challenge from `user.twoFactorMethods`. It calls `userRepository.findForSignInByOAuthIdentity(..., new Date())`.
- `findByIdWithPendingEmail(id)`: loads the `select: false` `pendingEmail`. It is used by `GET /account` and the email-change and sign-in views.
- `emailOrPendingEmailTaken(email, excludingId)`: request-time collision check. The unique indexes do the swap-time check.
- `emailTaken(email)`: returns `Promise<boolean>`. It is signup's duplicate-email pre-check.

## Relationships
- Delegates every function to `src/modules/users/repository.ts` (`userRepository`). It contains no query logic of its own.
- Imports only `ClientSession` as a type, from `mongoose`.
- `src/modules/users/friends/account.ts`, `src/modules/users/services/export-profile.ts` and `src/modules/users/services/index.ts` are graph neighbors, but this file shows no direct interaction with them.

## Notes
- `findForLogin` and `findByOAuthIdentity` exclude deactivated and soft-deleted accounts. The exception is an owner-scheduled deletion still inside its grace period. That account is returned so sign-in can offer a restore. Callers must tell the two cases apart using `isAuthenticatable` and `isRestorable`.
- Both sign-in lookups pass `new Date()` to the repository, so the grace-period check uses the call time.
- The credentialed lookups (`findByIdWithCredentials`, `findForLogin`, `findByOAuthIdentity`) return secret fields. Callers should handle the result accordingly.
