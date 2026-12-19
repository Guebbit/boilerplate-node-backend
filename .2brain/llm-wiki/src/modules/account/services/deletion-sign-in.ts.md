---
source: src/modules/account/services/deletion-sign-in.ts
generated_at: 2026-12-19T06:18:16.520617+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/deletion-sign-in.ts

## Purpose
Handles the sign-in side of the account-deletion grace period. When an account whose owner scheduled erasure signs in, it gets no session. It gets a "claim check" (a restore challenge token). Redeeming that token at `POST /account/login/restore` cancels the deletion and yields the data needed to start the session.

## Key elements
- **`buildDeletionPending(user, amr)`** issues a `DELETION_RESTORE_TOKEN_TYPE` token through `issueToken`. The token lives for `MFA_CHALLENGE_TTL_MS` and carries the `amr` (how the sign-in was proven). It returns a `DeletionPending` body with `deletionPending: true`, `challenge`, `expiresAt` and `purgeAt`. It is marked `@internal`: it mints a claim check without a password, so only the login doors may call it, and it is kept off `accountService`.
- **`RestoredSignIn`** is the interface `{ user, amr }` returned on a successful redemption.
- **`restoreAtSignIn(challenge, context)`** is the exported entry point for `POST /account/login/restore`. It looks up the live token with `findLiveTokenEntry` and passes the result to the private `redeem`. Database errors are mapped through `rejectDatabaseEnvelope('auth', error)`.
- **`redeem`** (private) checks that the token entry exists, has an `amr`, and that the user is still `isRestorable`. It then calls `spendThen` with `restoreWrites(user, new Date())`, so the token spend and the restore writes run together. If the spend succeeds, it runs `finishRestore(user, 'sign-in', context)` and returns `generateSuccess({ user, amr })`.

## Relationships
- **`./account-deletion`** supplies `restoreWrites` and `finishRestore`, which do the actual restore work.
- **`./tokens`** supplies `issueToken`, `findLiveTokenEntry` and `spendThen`.
- **`./two-factor-challenge`** supplies `MFA_CHALLENGE_TTL_MS`, so the claim check has the same lifetime as an MFA challenge.
- **`../token-types`** supplies `DELETION_RESTORE_TOKEN_TYPE`.
- **`src/modules/users/index.ts`** supplies `isRestorable` and the `UserDocument` type.
- **`src/infrastructure/http/response.ts`** supplies `generateSuccess` and `generateReject`.
- **`src/infrastructure/http/errors.ts`** supplies `rejectDatabaseEnvelope`.
- **`src/infrastructure/i18n/index.ts`** supplies `t`, used for the 401 message `account.login.restore-challenge-invalid`.
- **Controllers** `post-login.ts`, `post-login-2fa.ts` and `get-oauth-callback.ts` are the login doors that sit in the same dependency graph. `restoreAtSignIn` returns `{ user, amr }` so the caller can mint the session.

## Notes
- Every refusal returns the same 401 with one message. It covers an unknown, expired or spent token, a missing `amr`, and an account whose grace has ended.
- The token is minted only after every factor the account has passed, so the second factor is asked once.
- Only the request whose own write removed the token may restore. If the write fails, the spend rolls back and the token stays live for a retry.
- `buildDeletionPending` falls back to `new Date()` for `purgeAt`. `isRestorable` guarantees `purgeAt` is set, and the optional type comes from the schema.
- `expiresAt` is computed from `Date.now()` after the token is issued, so it may differ slightly from the token's stored expiry.
