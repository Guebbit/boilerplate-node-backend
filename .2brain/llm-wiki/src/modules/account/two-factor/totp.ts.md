---
source: src/modules/account/two-factor/totp.ts
source_sha256: 5f72e6b47ff655bce4b4fb601e38e511c617eaed87774aac0cd032c3f56ab047
context_sha256: a448688f016f2f4296350eb3387710f19b2871350da46ad686628ee3268efde0
generated_at: 2026-12-14T11:43:01.973761+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/two-factor/totp.ts

## Purpose
Pure crypto and verification logic for TOTP two-factor methods: encrypting and decrypting the stored secret, building the enrollment `otpauth://` URI, and verifying six-digit codes. It does no database access, so it can be unit-tested with fixed clocks and known secrets. `src/modules/account/two-factor/methods/totp.ts` is the adapter that reads and writes the user document.

## Key elements
- `totpBinding(methodId)` returns the `SecretBinding` for a TOTP secret. It uses purpose `totp` and AAD `users:twoFactorMethods.secret:<methodId>`. Re-encryption jobs also rewrap under this binding.
- `encryptTotpSecret(plaintext, methodId)` encrypts a base32 secret with `encryptVersionedSecret`, using the TOTP key ring and the binding. The result goes in the method entry's `secret`.
- `decryptTotpSecret(stored, methodId)` reverses the encryption. It throws on a malformed format, a wrong key or key version, or an auth-tag mismatch (tampering).
- `buildOtpauthUri(secret, label)` returns the `otpauth://` URI an authenticator app scans. The frontend renders the QR code. The issuer is the display-name part of `NODE_SMTP_SENDER`, falling back to `'Account'`.
- `TotpVerification` is `{ valid, timeStep? }`. `timeStep` is present only when the code is valid, and the caller stores it as `lastUsedStep`.
- `verifyTotpCode(secret, code, afterTimeStep?)` wraps otplib's `verify`. It allows one 30-second step of skew either side. It rejects any step at or before `afterTimeStep` (replay protection). It resolves to a `TotpVerification`.

## Relationships
- `src/infrastructure/security/versioned-secret.ts` supplies `encryptVersionedSecret`, `decryptVersionedSecret` and the `SecretBinding` type. It defines the ciphertext wire format.
- `src/modules/account/session/config.ts` supplies `getTotpEncryptionKeyRing()`.
- `src/infrastructure/adapters/config.ts` supplies `mailConfig()`, used only for the issuer name.
- `src/modules/account/two-factor/methods/totp.ts` is the adapter that uses these functions against the user document.
- `src/modules/account/two-factor/index.ts` sits in the same module.
- `src/modules/account/services/two-factor-enrollment.ts` and `src/modules/account/services/reencrypt.ts` are related consumers.
- `src/modules/account/tests/unit/two-factor.test.ts`, `src/modules/account/tests/integration/reencrypt.test.ts`, `tests/support/authenticator.ts` and `scenarios/users.ts` are related tests and fixtures.

## Notes
- The AAD is the method entry's `_id`, so a ciphertext only decrypts on the entry it was written for. Copying it to another entry fails.
- `verifyTotpCode` never rejects. otplib `verify` throws on a malformed token (wrong length, non-digits), and the code turns that into `{ valid: false }`. The verification chain then tries other factors, and a ten-character backup code would fail that guardrail on every attempt.
- The tolerance is deliberately one step (30 s). Widening it weakens the six-digit code's guessing cost.
- `afterTimeStep` should be `undefined` on a first-ever verification, such as enrollment confirmation.
