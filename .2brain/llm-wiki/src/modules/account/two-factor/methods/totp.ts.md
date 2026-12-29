---
source: src/modules/account/two-factor/methods/totp.ts
source_sha256: 0caf1500dabe96e8b6a99aea20b9bdb6c19ac3f22c3f5581749e7ea2f3b7eefb
context_sha256: f7f0871feaa646db802c801151385a811fed0a638c20e8052f745b989d6bb654
generated_at: 2026-12-29T06:27:08.888370+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/two-factor/methods/totp.ts

## Purpose
Registry adapter that plugs TOTP (authenticator-app) two-factor into the `TwoFactorMethodHandler` interface. It is a device method, so it delivers nothing. It mints a secret at setup and checks the six-digit code at verification. The actual crypto lives in `../totp.ts`.

## Key elements
- `totpMethod` (exported `TwoFactorMethodHandler`): `name: 'totp'`, `delivers: false`, `available()` always true, `eligibility()` always `{ enrollable: true }`, `target()` undefined.
- `setup(user, entry)`: generates a base32 secret with `otplib`'s `generateSecret()`. It stores the encrypted form on `entry.secret`, keyed to `entry._id`. It returns the plaintext `secret` and an `otpauthUri` built from the user's email, for the client to show once.
- `verify(user, entry, code)`: returns `'unread'`, `'missed'` or `'matched'`.
  - No stored secret gives `'unread'`.
  - It decrypts the secret and calls `verifyTotpCode(secret, code, entry.lastUsedStep)`.
  - An invalid code gives `'missed'`.
  - A valid code goes through `accountUserService.claimTotpStep(...)`. A successful claim gives `'matched'` and updates `entry.lastUsedStep`. A failed claim gives `'missed'`.
- `reportUnreadable` (private): logs an error with the user id only, never the secret. It also records the error on the active span, increments `authTwoFactorSecretUnreadableTotal`, and resolves `'unread'`.

## Relationships
- `../totp.ts`: supplies `buildOtpauthUri`, `encryptTotpSecret`, `decryptTotpSecret` and `verifyTotpCode`.
- `../registry`: defines the `TwoFactorMethodHandler` type this object implements.
- `@modules/users/friends/account`: `accountUserService.claimTotpStep` does the replay-protection write.
- `@modules/users` (index and model): provides the `UserDocument` type.
- `@infrastructure/adapters/logger` and `@infrastructure/observability/tracer`: used for error logging and `recordErrorOnActiveSpan`.
- `../../metrics`: provides the `authTwoFactorSecretUnreadableTotal` counter.

## Notes
- Replay protection: the claim is a conditional write in which only a later time step wins. Two concurrent requests with the same code cannot both pass, and the loser is treated as a wrong code (`'missed'`).
- Decryption failure is handled differently by entry state.
  - An armed entry (`enrolledAt` set) reports `'unread'`, so other factors can still be tried.
  - An unarmed entry (during `/confirm`) rethrows, so it doesn't look like a wrong code.
- Only decryption errors reach the rejection handler. A failure in `claimTotpStep` still propagates.
- `setup` relies on `entry._id` already existing. A comment says `two-factor-enrollment.ts` pushes the entry first.
