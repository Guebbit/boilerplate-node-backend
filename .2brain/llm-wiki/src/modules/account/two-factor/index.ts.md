---
source: src/modules/account/two-factor/index.ts
source_sha256: 32e4fd3c656c88a34dd7047a9318ca24c2fd8d25089ea08d72685c804b7574f8
context_sha256: 6258f4a2e4a70ad97ab9cfb93f4870919efd33964f932cffc6d85eb5de8d2c35
generated_at: 2026-12-25T00:14:30.607956+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/two-factor/index.ts

## Purpose
Barrel file for the two-factor module. It re-exports the method registry used by the services, along with the pure crypto and policy helpers (backup codes, delivered codes, lockout constants, TOTP). Unit suites and the admin recovery path can import these helpers directly from here.

## Key elements
This file has no logic of its own. It only re-exports:
- **Registry** (`./registry`): `availableTwoFactorMethods`, `orderedEntries`, `twoFactorMethod`, and the types `FactorCheck`, `MethodEligibility` and `TwoFactorMethodHandler`.
- **Backup codes** (`./backup-codes`): `BACKUP_CODE_COUNT`, `generateBackupCodes`, `generateBackupCodeSalt`, `hashBackupCode`, `hashBackupCodes`.
- **Delivered codes** (`./delivered-codes`):
  - Constants: `DELIVERED_CODE_MAX_ATTEMPTS`, `DELIVERED_CODE_RESEND_SECONDS`, `DELIVERED_CODE_TTL_MS`.
  - Functions: `armDeliveredCode`, `checkDeliveredCode`, `deliveryCooldownRemaining`, `generateDeliveredCode`, `hashDeliveredCode`.
  - Type: `DeliveredCodeVerdict`.
- **Delivered code verification** (`./delivered-code-verify`): `verifyDeliveredCode`.
- **Typed code cleanup** (`./typed-code`): `cleanTypedCode`.
- **Lockout** (`./lockout`): `MFA_LOCK_MAX_MS`, `MFA_LOCK_MS`, `MFA_LOCK_POLICY`, `MFA_MAX_FAILURES`, `MFA_MAX_TOTAL_FAILURES`, `lockLengthMs`.
- **TOTP** (`./totp`): `buildOtpauthUri`, `decryptTotpSecret`, `encryptTotpSecret`, `verifyTotpCode`, and the type `TotpVerification`.

## Relationships
- Directly re-exports from the sibling modules `registry.ts`, `backup-codes.ts`, `delivered-codes.ts`, `delivered-code-verify.ts` and `lockout.ts`. It also re-exports `typed-code` and `totp`, which are not in the neighbor list.
- The services in `src/modules/account/services/` (`reauth.ts`, `two-factor-enrollment.ts`, `two-factor-lockout.ts`, `two-factor-outcomes.ts`) are neighbors in the dependency graph. The file's doc comment says the registry is what "the services drive".
- The unit and integration tests under `src/modules/account/tests/` are also neighbors. Per the doc comment, the unit suites use the pure helpers directly. The tests include `two-factor.test.ts`, `two-factor-outcomes.test.ts`, `code-normalization-conformance.test.ts`, `two-factor-concurrency.test.ts` and `held-requests.test.ts`.

## Notes
- The doc comment says the admin recovery path also imports the crypto helpers from this barrel.
- Importing from here, rather than from the individual files, keeps consumers independent of the internal file layout.
