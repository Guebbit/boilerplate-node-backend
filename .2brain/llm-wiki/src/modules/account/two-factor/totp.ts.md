---
source: src/modules/account/two-factor/totp.ts
source_sha256: 5f72e6b47ff655bce4b4fb601e38e511c617eaed87774aac0cd032c3f56ab047
context_sha256: c6e260b99c9c7a395925eca63325e8e1c7ae2815a6826fc60f322884fbf0c41d
generated_at: 2026-12-29T06:27:16.753790+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/two-factor/totp.ts

## Purpose
Pure crypto and verification helpers for TOTP (authenticator-app) two-factor methods: encrypting and decrypting the stored secret, building the enrollment `otpauth://` URI, and verifying codes. It has no database access, so it can be unit-tested with fixed clocks and known secrets. `methods/totp.ts` is the adapter that reads and writes the user document.

## Key elements
- `totpBinding(methodId)` returns a `SecretBinding` with purpose `totp` and AAD `users:twoFactorMethods.secret:<methodId>`. Re-encryption jobs also rewrap under this binding.
- `encryptTotpSecret(plaintext, methodId)` encrypts a base32 secret into a versioned ciphertext. It uses the TOTP key ring and binds the ciphertext to the method entry's `_id`.
- `decryptTotpSecret(stored, methodId)` reverses that. It throws on a malformed format, a wrong key or version, or an auth-tag mismatch.
- `buildOtpauthUri(secret, label)` builds the `otpauth://` URI via otplib's `generateURI`. The frontend renders it as a QR code. The issuer is the display-name part of `NODE_SMTP_SENDER` (the text before `<`), falling back to `'Account'`.
- `TotpVerification` is the result type `{ valid, timeStep? }`. `timeStep` is present only when the code is valid.
- `verifyTotpCode(secret, code, afterTimeStep?)` verifies a code with otplib `verify`. It allows ±30 s of tolerance and rejects any step at or before `afterTimeStep`, which is replay protection. It returns a `Promise<TotpVerification>`.

## Relationships
- `@infrastructure/security/versioned-secret` supplies `encryptVersionedSecret`, `decryptVersionedSecret` and the `SecretBinding` type. This file only adds the TOTP-specific binding.
- `session/config` supplies `getTotpEncryptionKeyRing()`, the key ring used for encryption and decryption.
- `@infrastructure/adapters/config` supplies `mailConfig()`, which provides the issuer name.
- `methods/totp.ts` is the adapter described above that builds on these helpers.

## Notes
- `verifyTotpCode` never rejects. otplib's `verify` throws on a malformed token (wrong length or non-digits), and the code catches that and returns `{ valid: false }`. The verification chain goes on to try other factors, and a ten-character backup code always fails the TOTP shape check.
- Callers should store the returned `timeStep` as the entry's `lastUsedStep` and pass it back as `afterTimeStep` next time. Leave it `undefined` on the first verification, such as enrollment confirm.
- Widening `TOTP_EPOCH_TOLERANCE_SECONDS` makes the six-digit code easier to guess. Don't raise it to accommodate slow clocks.
- Ciphertext is bound to the entry `_id` through the AAD, so a stored secret can't be decrypted under a different method entry.
