---
source: src/modules/users/services/lookups.ts
source_sha256: 9d48b500767a783215a8b9aff5c25976dad4e123a2f28caadcc0026498269cb6
context_sha256: 607cc8a27c81d6a06ace12a377ac8d1edf63248ef521e712fbdaf795d80eda08
generated_at: 2026-12-29T06:37:04.022191+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/lookups.ts

## Purpose
The read side of the `account` end of the users module's shared kernel. It exposes named lookups over `userRepository`, each named for the question it answers, and one write guard (`refuseTakenEmail`). It deliberately publishes no raw `save`, `build`, `create` or arbitrary-filter handles. Each write operation takes only the fields its one caller has and does only the mutation its name promises.

## Key elements
- `findAuthenticatableById(id)`: finds an authenticatable account by id. The query already excludes inactive and soft-deleted accounts.
- `findByIdWithCredentials(id, session?)`: returns the hydrated document with every `select: false` field loaded (password, tokens, 2FA). If a `session` is passed, the read joins that transaction.
- `findForLogin(email)`: finds the account for an email/password login, including the password hash. It passes the current date to `userRepository.findForSignInByEmail`. Deactivated and soft-deleted accounts are excluded, except an owner-scheduled deletion still inside its grace period, which is returned so sign-in can offer a restore.
- `findByOAuthIdentity(provider, providerId)`: finds the credentialed account already linked to a federated identity. It uses the same filtering and grace-period behavior as `findForLogin`. It loads `select: false` fields so a 2FA challenge can be built from `twoFactorMethods`.
- `findByIdWithPendingEmail(id)`: loads the account with `pendingEmail`, which is `select: false`.
- `emailOrPendingEmailTaken(email, excludingId)`: the request-time collision check. Reserved addresses count as taken. The unique indexes do the swap-time check.
- `emailTaken(email)`: returns whether the email belongs to some account or is reserved for its undo. It is the pre-check for every door that creates an account.
- `EmailTakenError`: extends `ConflictError`. It is raised when an address is taken or reserved, and the response layer answers 409.
- `refuseTakenEmail(email, session)`: runs `emailTaken` inside a write's transaction. It throws `EmailTakenError('Already exists')` if the address is taken or reserved. The email must already be normalised.

## Relationships
- `src/modules/users/repository.ts`: every lookup delegates to `userRepository`.
- `src/infrastructure/http/errors.ts`: supplies `ConflictError`, the base class of `EmailTakenError`.
- `src/modules/users/services/index.ts`: the barrel that publishes these lookups.
- `src/modules/users/friends/account.ts`, `controllers/post-user.ts`, `services/create.ts` and `services/credentials.ts` are neighbors in the dependency graph and sit on the consuming side of these lookups. The file itself shows no direct calls to or from them.

## Notes
- `findForLogin` and `findByOAuthIdentity` can return an account in a scheduled-deletion grace period. The doc comments say callers must tell the two cases apart using `isAuthenticatable` and `isRestorable`.
- The unique index guards only a current address, so any write that gives an account a new address should call `refuseTakenEmail` first. That call is what keeps a reserved address reserved.
