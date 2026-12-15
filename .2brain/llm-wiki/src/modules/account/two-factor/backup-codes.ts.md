---
source: src/modules/account/two-factor/backup-codes.ts
source_sha256: c6c69b74878aca694b9a4c63c2fe9c73d16271c22d84132fa47875c5d4f1032f
context_sha256: bf44b80f876c9457e17ab4457503cc887f1e82aa44ef1b246313185284fa2a36
generated_at: 2026-12-14T11:41:44.066106+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/two-factor/backup-codes.ts

## Purpose
Generates and hashes one-time backup codes, the recovery path shared by every two-factor method. Because they recover the account rather than a single factor, they are minted when an account arms a method while holding none. They are shown to the user once and never again.

## Key elements
- `BACKUP_CODE_COUNT` (10): the number of codes per account.
- `generateBackupCodes()`: returns 10 fresh plaintext codes. Each is 5 random bytes (40 bits), hex-encoded. The plaintext is never stored.
- `generateBackupCodeSalt()`: returns a 16-byte random salt, hex-encoded. One salt is minted per set of codes and reused for every code in the set.
- `hashBackupCode(code, salt)`: runs scrypt (64-byte output) over the code with the account's salt and returns a hex digest. This is the stored form for `twoFactorBackupCodes`. The salt is the account's `twoFactorBackupCodeSalt`.
- `hashBackupCodes(codes, salt)`: hashes a whole set under one salt.

## Relationships
- Graph neighbors include `src/modules/account/two-factor/index.ts` (the same module), the enrollment and lockout services (`src/modules/account/services/two-factor-enrollment.ts`, `src/modules/account/services/two-factor-lockout.ts`), unit and concurrency tests (`src/modules/account/tests/unit/two-factor.test.ts`, `src/modules/account/tests/integration/two-factor-concurrency.test.ts`), and `scenarios/users.ts`. This file's content shows no imports or references to any of them. Their use of these helpers is not visible here.
- The doc comments say the codes are minted at method arming and checked in login recovery. The code that does this is not in this file.
- The only dependency is Node's `node:crypto` (`randomBytes`, `scryptSync`).

## Notes
- The salt is per user, not per code. A per-code salt would require up to `BACKUP_CODE_COUNT` scrypt calls on a single login attempt, which would make recovery a cheap CPU-burner.
- Scrypt is used instead of a plain hash because 40-bit codes fall below the NIST 800-63B 112-bit threshold for look-up secrets stored as plain hashes. Without it, a database dump could be turned into working codes quickly on a GPU.
- `scryptSync` is synchronous and blocks the event loop. Verifying a code costs one scrypt call, and `hashBackupCodes` costs one per code.
- The hashing functions use scrypt's default cost parameters, since none are passed.
