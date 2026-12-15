---
source: src/modules/account/two-factor/methods/totp.ts
source_sha256: 2ced05bdea03e9aa768202189c0d064c5821ea18ea0b5deb05a311043807df27
context_sha256: f7f0871feaa646db802c801151385a811fed0a638c20e8052f745b989d6bb654
generated_at: 2026-12-14T11:42:32.060600+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/two-factor/methods/totp.ts

## Purpose
The two-factor handler for authenticator apps (TOTP). It is a "device" method: it delivers nothing to the user. It mints a shared secret at enrollment and checks the six-digit code the app derives from that secret. The crypto lives in the sibling module `src/modules/account/two-factor/totp.ts`. This file is only the adapter that plugs that crypto into the two-factor registry.

## Key elements
- **`totpMethod`** (exported `TwoFactorMethodHandler`): the handler, with `name: 'totp'` and `delivers: false`.
  - `available()` always returns `true`.
  - `eligibility()` always returns `{ enrollable: true }`.
  - `target()` returns `undefined`.
  - **`setup(user, entry)`**:
    - Generates a fresh base32 secret with otplib's `generateSecret()`.
    - Stores it encrypted on `entry.secret` via `encryptTotpSecret(secret, String(entry._id))`.
    - Resolves `{ method, delivers: false, secret, otpauthUri }`, where the URI comes from `buildOtpauthUri(secret, user.email)`.
  - **`verify(user, entry, code)`**:
    - Resolves `'unread'` if the entry has no secret.
    - Decrypts the stored secret, then calls `verifyTotpCode(secret, code, entry.lastUsedStep)`.
    - Resolves `'missed'` if the code is invalid or has no `timeStep`.
    - Otherwise claims the time step through the account user service. A successful claim sets `entry.lastUsedStep` and resolves `'matched'`. A failed claim resolves `'missed'`.
- **`reportUnreadable(user, error)`** (module-private): logs an error with the user id and the extracted error message, never the secret. It records the error on the active span, increments `authTwoFactorSecretUnreadableTotal`, and resolves `'unread'`.

## Relationships
- **`../registry`** (`src/modules/account/two-factor/registry.ts`): supplies the `TwoFactorMethodHandler` type that `totpMethod` implements.
- **`../totp`** (`src/modules/account/two-factor/totp.ts`): provides `buildOtpauthUri`, `encryptTotpSecret`, `decryptTotpSecret` and `verifyTotpCode`.
- **`@modules/users/friends/account`** (`src/modules/users/friends/account.ts`): `accountUserService` is used to perform the replay-protection step claim.
- **`@modules/users`** (`src/modules/users/index.ts`): supplies the `UserDocument` type.
- **`../../metrics`** (`src/modules/account/metrics.ts`): provides the `authTwoFactorSecretUnreadableTotal` counter.
- **`@infrastructure/adapters/logger`**: used for the error log.
- **`@infrastructure/observability/tracer`**: `recordErrorOnActiveSpan` records the decryption failure.

## Notes
- **Replay protection:** the step claim is a conditional write in which only a later time step wins. Two concurrent requests with the same code cannot both succeed, and the loser gets `'missed'`.
- **Decryption failure:**
  - If the entry is armed (`enrolledAt` is set), the failure is reported through `reportUnreadable` and resolves `'unread'`. Other factors can then be tried.
  - If the entry is not armed (for example a `/confirm`), the error is rethrown so it does not look like a wrong code.
- Only decryption errors reach that handler. A failure in the step claim propagates.
- The secret is encrypted with the entry's `_id` as an extra argument, and decryption uses the same value.
- `setup` returns the plaintext secret in its result so it can be shown to the user, while only the encrypted form is stored on the entry.
