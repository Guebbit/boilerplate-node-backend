---
source: src/modules/account/two-factor/backup-codes.ts
source_sha256: c6c69b74878aca694b9a4c63c2fe9c73d16271c22d84132fa47875c5d4f1032f
context_sha256: f07365a4d283eb67e563b417f7d7f77996eaedbccea0bad334feaf0373c7b65e
generated_at: 2026-12-25T00:14:23.811284+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/two-factor/backup-codes.ts

## Purpose
Generates and hashes one-time backup codes, the recovery path shared by every two-factor method. Because they recover the account rather than a single factor, they are minted when an account arms a method while holding none, and they are shown to the user only once.

## Key elements
- `BACKUP_CODE_COUNT` (10): the number of codes per account.
- `generateBackupCodeSalt()`: returns a 128-bit salt as hex (16 random bytes). It is minted once per set of codes and reused for all of them.
- `generateBackupCodes()`: returns 10 plaintext codes. Each is 5 random bytes, hex-encoded (40 bits). The plaintext is never stored.
- `hashBackupCode(code, salt)`: returns the scrypt digest as hex (64-byte output) for one code under the account's `twoFactorBackupCodeSalt`. The result is stored in `twoFactorBackupCodes`.
- `hashBackupCodes(codes, salt)`: maps `hashBackupCode` over a freshly minted set, using the same salt for every code.

## Relationships
- `index.ts` in the same directory is the module's two-factor entry point and sits next to this file in the dependency graph.
- `two-factor-enrollment.ts` and `two-factor-lockout.ts` (in `services/`) are graph neighbors of this file. They sit on either side of the code lifecycle: minting at enrollment, and recovery or lockout handling.
- `two-factor.test.ts`, `two-factor-concurrency.test.ts`, `held-requests.test.ts` and `scenarios/users.ts` are related tests and fixtures.
- The file itself imports only `node:crypto` (`randomBytes`, `scryptSync`).

## Notes
- Storage uses scrypt with a per-user salt instead of a plain hash. At 40 bits, the codes fall short of NIST 800-63B's 112-bit threshold for look-up secrets that may be stored with a plain hash. A bare sha256 of such a code could be brute-forced quickly from a database dump.
- The salt is per user, not per code, on purpose. A per-code salt would cost up to `BACKUP_CODE_COUNT` scrypt calls on a single login attempt, which would make the recovery path a cheap CPU-burner.
- `scryptSync` is synchronous and blocks the event loop, so hashing a full set means 10 sequential scrypt calls.
- Both the codes and the salt are hex strings. The salt is 128 bits, matching the entropy of other one-time secrets on this schema.
