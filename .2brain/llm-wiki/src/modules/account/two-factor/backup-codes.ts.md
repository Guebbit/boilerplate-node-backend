---
source: src/modules/account/two-factor/backup-codes.ts
source_sha256: c6c69b74878aca694b9a4c63c2fe9c73d16271c22d84132fa47875c5d4f1032f
context_sha256: 4842faf7a634981d235667bbf836c89745c35487419ed3628056956c1eea5ad4
generated_at: 2026-12-29T06:26:53.852134+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/two-factor/backup-codes.ts

## Purpose
Generates and hashes one-time backup codes, the account-level recovery path shared by every two-factor method. Codes recover the account rather than any single factor. They are minted when an account arms a method while holding none, and they are shown to the user only once.

## Key elements
- `BACKUP_CODE_COUNT` (10): the number of codes in a set.
- `generateBackupCodes()`: returns 10 fresh codes. Each is 5 random bytes, hex-encoded (40 bits). The plaintext is shown once and never stored.
- `generateBackupCodeSalt()`: returns a 16-byte random salt, hex-encoded. One salt is minted per set of codes.
- `hashBackupCode(code, salt)`: runs scrypt (64-byte key) over a code with the account's salt and returns the hex digest. The digest is stored in `twoFactorBackupCodes`. The salt is the account's `twoFactorBackupCodeSalt`.
- `hashBackupCodes(codes, salt)`: hashes a whole set under the same salt.

## Relationships
- `two-factor/index.ts` is a neighbor in the dependency graph, most likely the module's entry point. The file content doesn't show how it uses this file.
- `services/two-factor-enrollment.ts` and `services/two-factor-lockout.ts` are services that depend on this file. The content doesn't show which functions they call.
- `tests/unit/two-factor.test.ts`, `tests/integration/two-factor-concurrency.test.ts` and `tests/integration/held-requests.test.ts` are related tests.

## Notes
- **Storage is scrypt, not a bare hash.** At 40 bits, a code is well below NIST 800-63B's 112-bit threshold for a look-up secret that may use a plain hash. A plain sha256 would let a database dump be brute-forced quickly on a GPU, so storage has to supply the strength.
- **One salt per user, not per code.** A per-code salt would cost up to `BACKUP_CODE_COUNT` scrypt calls on a single login attempt. That would make the recovery path a cheap CPU-burner.
- The salt size (128 bits) matches what other one-time secrets on this schema use.
- The module has no verification function. It only generates and hashes. Comparing a submitted code against stored digests is handled elsewhere.
