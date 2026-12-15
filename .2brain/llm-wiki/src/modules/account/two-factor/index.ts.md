---
source: src/modules/account/two-factor/index.ts
source_sha256: 32e4fd3c656c88a34dd7047a9318ca24c2fd8d25089ea08d72685c804b7574f8
context_sha256: d7608346bd0d310ba6bc5cda3a5bfe90f138b2f05e1aa1ee8b1c8361779c42c4
generated_at: 2026-12-14T11:42:03.936818+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/two-factor/index.ts

## Purpose
Barrel file for the two-factor module. It re-exports the method registry that the account services use, along with the pure crypto and lockout helpers that the unit tests and the admin recovery path import directly.

## Key elements
This file has no logic of its own. It only re-exports the following:

- **Registry** (`./registry`): `availableTwoFactorMethods`, `orderedEntries`, `twoFactorMethod`, and the types `FactorCheck`, `MethodEligibility`, `TwoFactorMethodHandler`.
- **Backup codes** (`./backup-codes`): `BACKUP_CODE_COUNT`, `generateBackupCodes`, `generateBackupCodeSalt`, `hashBackupCode`, `hashBackupCodes`.
- **Delivered codes** (`./delivered-codes`): the constants `DELIVERED_CODE_MAX_ATTEMPTS`, `DELIVERED_CODE_RESEND_SECONDS`, `DELIVERED_CODE_TTL_MS`. It also exports `armDeliveredCode`, `checkDeliveredCode`, `deliveryCooldownRemaining`, `generateDeliveredCode`, `hashDeliveredCode`, and the type `DeliveredCodeVerdict`.
- **Delivered-code verification** (`./delivered-code-verify`): `verifyDeliveredCode`.
- **Typed-code cleanup** (`./typed-code`): `cleanTypedCode`.
- **Lockout** (`./lockout`): `MFA_LOCK_MAX_MS`, `MFA_LOCK_MS`, `MFA_LOCK_POLICY`, `MFA_MAX_FAILURES`, `MFA_MAX_TOTAL_FAILURES`, `lockLengthMs`.
- **TOTP** (`./totp`): `buildOtpauthUri`, `decryptTotpSecret`, `encryptTotpSecret`, `verifyTotpCode`, and the type `TotpVerification`.

## Relationships
- It aggregates the sibling modules `registry.ts`, `backup-codes.ts`, `delivered-codes.ts`, `delivered-code-verify.ts`, `lockout.ts`, and `totp.ts`. It also re-exports `./typed-code`, which isn't in the neighbor list.
- The services in `src/modules/account/services/` (`reauth.ts`, `two-factor-enrollment.ts`, `two-factor-lockout.ts`, `two-factor-outcomes.ts`) are neighbors in the dependency graph. The file header says the registry is what the services drive.
- The unit and integration tests under `src/modules/account/tests/` are also neighbors. These include `two-factor.test.ts`, `two-factor-outcomes.test.ts`, `two-factor-concurrency.test.ts`, and `code-normalization-conformance.test.ts`. The header says the unit suites reach for the crypto helpers directly.

## Notes
- Consumers can import everything from this barrel instead of the individual files. Add new public two-factor exports here.
