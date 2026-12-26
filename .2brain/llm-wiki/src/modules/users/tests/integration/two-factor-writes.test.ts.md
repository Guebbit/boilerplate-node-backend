---
source: src/modules/users/tests/integration/two-factor-writes.test.ts
source_sha256: 7360d26a3fd760e8c3ea65011464265617e8abd4d4b167da2ccf2f17fcb9004f
context_sha256: d46b6224af4eab109e5f9b6d869f0f18bf653e68f00a9d6d77daee1b3711aba6
generated_at: 2026-12-25T00:38:37.726073+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/two-factor-writes.test.ts

## Purpose
Integration tests for the account service's two-factor write paths. Each case loads two copies of the same account, as two in-flight requests would, and lets them write in turn. This checks that `persistTwoFactorMethods` writes only what the caller changed, per method, in one atomic update. It must not overwrite the whole array as it was loaded. The file also covers backup-code spending and the derived armed flag.

## Key elements
- **`ARMED`**: fixture array with an armed TOTP method (secret, `lastUsedStep`) and an armed email method (code hash, sent and expiry times, attempts).
- **`load(id)`**: loads one copy of the account with credentials through `accountUserService.findByIdWithCredentials`. It throws if the user is missing.
- **`field(id, method, key)`**: reads one field of one method's stored entry, fresh from the database.
- **`entryOf(user, method)`**: returns a method's entry on a loaded copy. It throws if the entry is absent, which signals a broken fixture.
- **`describe('persistTwoFactorMethods')`** cases:
  - A TOTP step claimed by another request is not rolled back.
  - Requests touching different methods both land without a lost-race error.
  - Fields the caller unset are cleared, and only those.
  - A method added after load is written alongside existing ones.
  - Passing `['totp']` drops only that method and keeps a concurrent change to the other.
  - Passing `'all'` drops every method.
  - Account-level fields such as `twoFactorBackupCodes` go out in the same update.
  - Two requests that both start the same enrollment end with one entry per method, and the last write wins.
  - A copy with no changes writes nothing and moves nothing.
  - A real change leaves the document's version and `updatedAt` alone.
  - A persisted copy is settled, so a second persist does not resend what the first wrote.
- **`withCodes()` / `codesOf(id)`**: helpers that build an account with three backup-code digests and read the stored digests back.
- **`describe('spendBackupCode')`** cases:
  - Only one of two copies holding the same code can spend it.
  - A code spent elsewhere does not come back when a stale copy persists.
  - A spend settles the copy, so its next persist does not resend the list.
- **`flagOf(id)` / `MINTED`**: helpers for the armed-flag suite (`describe('the armed flag and the first backup-code set')`). `flagOf` reads the stored `twoFactorEnabledAt`. `MINTED` is a freshly minted salt and digest set, as `confirm` would hand to the write. The prompt cuts off inside this suite, so its cases are not documented here.

## Relationships
- **`../../friends/account`**: supplies `accountUserService`. The tests call `findByIdWithCredentials`, `claimTotpStep`, `persistTwoFactorMethods` and `spendBackupCode`.
- **`../factories`** (`@modules/users/tests/factories`): `createUser` seeds accounts. `userRepository` is imported there too.
- **`../../model`**: supplies the `TwoFactorMethodRecord` and `UserDocument` types.
- **`@infrastructure/persistence/versioning`**: `versionOf` checks that persists leave the document version unchanged.
- **`@tests/setup-test-db`**: `setupTestDb()` is called at module load to set up the test database.
- **`repository.ts`**: no direct use is visible in this part of the file.

## Notes
- The tests assert that these writes are not account edits. A real change keeps the same `versionOf` value and `updatedAt`. Writes that touch different methods do not raise a lost-race error.
- Several cases use stale copies on purpose, so an unsettled or full-array write would show up as a regression.
- `Types` from mongoose and `userRepository` are imported, but no use of them appears in the visible portion.
