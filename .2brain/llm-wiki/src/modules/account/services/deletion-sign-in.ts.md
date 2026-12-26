---
source: src/modules/account/services/deletion-sign-in.ts
source_sha256: 7f9dcef05cca270d97b68b568646c5ae7b147e1b75fefc6e52791c449e61a5e0
context_sha256: e437e4412500c7dae784fe8233c6a61ac066f3c20eb95b6f7ccbba1bebf09dce
generated_at: 2026-12-24T23:58:53.896117+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/deletion-sign-in.ts

## Purpose
Handles the sign-in side of the account-deletion grace period. When an account has scheduled its own erasure, login does not create a session. It returns a short-lived "claim check" (a `DeletionPending` body). Redeeming that check at `POST /account/login/restore` cancels the deletion and returns what the caller needs to start the session.

## Key elements
- **`buildDeletionPending(user, amr)`**: Issues a `DELETION_RESTORE_TOKEN_TYPE` token via `issueToken`. The token has a TTL of `MFA_CHALLENGE_TTL_MS` and stores `{ amr, epoch: epochOf(user) }`. It resolves to `{ deletionPending: true, challenge, expiresAt, purgeAt }`. It is marked `@internal` and is called only after all of the account's factors have passed, so the second factor is asked only once. It is deliberately not on `accountService`, because it mints a claim check without a password.
- **`RestoredSignIn`**: Interface `{ user: UserDocument; amr: readonly string[] }`. It is what a redeemed claim check returns.
- **`redeem` (private)**: Takes a live token lookup result and refuses with 401 (`account.login.restore-challenge-invalid`) if any of these hold:
  - no entry was found;
  - the entry has no `amr`;
  - the user is not `isRestorable`;
  - `sessionEnded(entry.epoch, user)` is true.

  Otherwise it calls `spendThen` with `restoreWrites(user, new Date())`. If the spend succeeded, it runs `finishRestore(user, 'sign-in', context)` and returns `generateSuccess({ user, amr })`. If not, it returns the 401.
- **`restoreAtSignIn(challenge, context)`**: The exported entry point for `POST /account/login/restore`. It calls `findLiveTokenEntry`, then `redeem`. Database errors are mapped by `rejectDatabaseEnvelope('auth', error)`.

## Relationships
- **Controllers**: `src/modules/account/controllers/post-login.ts`, `src/modules/account/controllers/post-login-2fa.ts` and `src/modules/account/controllers/get-oauth-callback.ts` are the login doors that produce the `DeletionPending` response through `buildDeletionPending`. `restoreAtSignIn` is the service behind the restore route.
- **`src/modules/account/services/account-deletion.ts`**: Supplies `restoreWrites` (the writes done in the same transaction as the token spend) and `finishRestore` (completes the restore).
- **`src/modules/account/services/tokens.ts`**: Supplies `issueToken`, `findLiveTokenEntry` and `spendThen`.
- **`src/modules/account/services/two-factor-challenge.ts`**: Supplies `MFA_CHALLENGE_TTL_MS`, which this file reuses as the claim check's lifetime.
- **`src/modules/account/token-types.ts`**: Supplies `DELETION_RESTORE_TOKEN_TYPE`.
- **`src/modules/account/domain/epoch.ts`**: Supplies `epochOf` and `sessionEnded`, used to invalidate a claim check once the account's sessions have ended.
- **`src/modules/users/authenticatable.ts`**: Supplies `isRestorable` and `UserDocument`.
- **Infrastructure**: `src/infrastructure/http/response.ts` supplies `generateReject` and `generateSuccess`. `src/infrastructure/http/errors.ts` supplies `rejectDatabaseEnvelope`. `src/infrastructure/i18n/index.ts` supplies `t` for the refusal message.
- **`src/modules/account/services/index.ts`**: The services barrel. The file's doc comment says `buildDeletionPending` stays off `accountService`.

## Notes
- Every refusal returns the same 401: unknown, expired, spent, or grace elapsed. The caller cannot tell these cases apart.
- Spend and restore happen in one transaction. If the write fails, the spend rolls back and the claim check stays usable for a retry. Only the request whose own write removed the token can restore.
- The epoch is stored on the claim check when it is issued, and the restore is refused if the account's sessions have ended since then.
- `purgeAt` falls back to `new Date()` only to satisfy the schema's optional type. `isRestorable` guarantees it is set.
