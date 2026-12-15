---
source: src/modules/account/services/deletion-sign-in.ts
generated_at: 2026-12-14T11:19:05.174288+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/deletion-sign-in.ts

## Purpose
Handles the sign-in side of the account-deletion grace period. When an account whose owner scheduled its erasure logs in, no session is created. The caller gets a "claim check" (a restore token) instead. Redeeming that token at `POST /account/login/restore` cancels the deletion and returns what the caller needs to start the session.

## Key elements
- **`buildDeletionPending(user, amr)`** — Issues a `DELETION_RESTORE_TOKEN_TYPE` token through `issueToken`. The token's TTL is `MFA_CHALLENGE_TTL_MS` and it stores the `amr`. Returns a `DeletionPending` body with `deletionPending: true`, `challenge`, `expiresAt` and `purgeAt`. It is called only after every factor has passed, so the second factor is asked once. Marked `@internal`, and kept off `accountService` because it mints a claim check without a password.
- **`RestoredSignIn`** — Interface `{ user, amr }`: the restored account and how it signed in.
- **`redeem` (private)** — Takes the live token lookup result. It refuses with a 401 unless there is a live entry with an `amr` and the user passes `isRestorable`. Otherwise it calls `spendThen` with `restoreWrites(user, new Date())`. If the spend succeeds, it runs `finishRestore(user, 'sign-in', context)` and returns `generateSuccess({ user, amr })`. If not, it returns the refusal.
- **`restoreAtSignIn(challenge, context)`** — Exported entry point for `POST /account/login/restore`. It looks up the live token with `findLiveTokenEntry`, then calls `redeem`. Database errors are mapped through `rejectDatabaseEnvelope('auth', error)`.

## Relationships
- **`src/modules/account/services/account-deletion.ts`** — Supplies `restoreWrites` (the writes that cancel the deletion) and `finishRestore`.
- **`src/modules/account/services/tokens.ts`** — Supplies `issueToken`, `findLiveTokenEntry` and `spendThen`.
- **`src/modules/account/services/two-factor-challenge.ts`** — Supplies `MFA_CHALLENGE_TTL_MS`, reused as the claim-check lifetime.
- **`src/modules/account/token-types.ts`** — Supplies `DELETION_RESTORE_TOKEN_TYPE`.
- **`src/modules/users/index.ts`** and **`src/modules/users/authenticatable.ts`** — The file imports `isRestorable` and the `UserDocument` type from `@modules/users`.
- **`src/infrastructure/http/response.ts`** — Supplies `generateReject`, `generateSuccess` and the response types.
- **`src/infrastructure/http/errors.ts`** — Supplies `rejectDatabaseEnvelope`.
- **`src/infrastructure/i18n/index.ts`** — Supplies `t(...)` for the refusal message `account.login.restore-challenge-invalid`.
- **Controllers** — `src/modules/account/controllers/post-login.ts`, `post-login-2fa.ts` and `get-oauth-callback.ts` are the login doors that the file's docs say may mint the claim check. `restoreAtSignIn` returns the data needed to mint the session.
- **`src/modules/account/services/index.ts`** — Neighbor in the dependency graph. The file's docs say `buildDeletionPending` stays off `accountService`.

## Notes
- Every refusal returns the same 401: unknown, expired or spent token, or an account whose grace period has ended. A caller can't tell these cases apart.
- Restore is transactional. Only the request whose own write removed the token may restore. If a write fails, the spend rolls back and the token stays live for a retry.
- `purgeAt` falls back to `new Date()` only to satisfy the schema's optional type. `isRestorable` guarantees it is set.
- `expiresAt` is computed from `Date.now()` after the token is issued, so it may differ slightly from the token's own stored expiry.
- Further background is in `docs/understand/data-retention-accounts.md#self-deletion-a-grace-under-one-month`.
