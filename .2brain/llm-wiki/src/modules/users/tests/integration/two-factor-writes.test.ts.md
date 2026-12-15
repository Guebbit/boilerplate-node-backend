---
source: src/modules/users/tests/integration/two-factor-writes.test.ts
source_sha256: 6634345f9f92801d6095b90a5d2be744f9f937c55f5244319a3d3ba20117ecd3
context_sha256: d46b6224af4eab109e5f9b6d869f0f18bf653e68f00a9d6d77daee1b3711aba6
generated_at: 2026-12-14T12:30:13.096925+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/two-factor-writes.test.ts

## Purpose
Integration tests for the account service's two-factor write paths. They check that `persistTwoFactorMethods` writes only what the caller changed, per method, in one atomic update, and never writes back the whole array as it was loaded. Each case loads two copies of one account and lets them write in turn, which simulates two requests in flight. The file also covers backup-code spending. The visible part of the file also starts a section on the derived armed flag (`flagOf`).

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `ARMED`: fixture with an armed TOTP method (`secret`, `lastUsedStep: 10`) and an armed email method (code hash, sent and expiry times, `codeAttempts: 1`).
- `load(id)`: loads one copy of the account with credentials through `accountUserService.findByIdWithCredentials`. It throws if the user is missing.
- `field(id, method, key)`: reads one field of one method's stored entry from a fresh load.
- `entryOf(user, method)`: returns a method's entry on a loaded copy. It throws if the entry is missing.
- `withCodes()`, `codesOf(id)`: create an armed account with three backup-code digests and a salt, and read the stored digests back.
- `flagOf(id)`: reads `twoFactorEnabledAt` fresh.
- `describe('persistTwoFactorMethods')` covers these behaviours:
  - A TOTP step claimed by another request, through `claimTotpStep`, is not overwritten by a stale copy.
  - Requests that touch different methods both land, with no lost-race error.
  - Only the fields the caller unset are cleared.
  - A method added after the copy was loaded is written beside the existing ones.
  - The second argument names the methods to drop. `['totp']` drops only that method and keeps a concurrent change to the other. `'all'` drops every method.
  - Account-level fields in the same write (`twoFactorBackupCodes`, `tokensValidAfter` via `markSessionsEnded`) go out in that one update.
  - Two requests that start the same enrollment leave one entry per method, and the last writer wins.
  - A copy with no change sends nothing and leaves the version and `updatedAt` unchanged.
  - A real change also leaves the version and `updatedAt` alone.
  - A persisted copy is settled, so a later persist does not resend values the first one wrote.
- `describe('spendBackupCode')` covers these behaviours:
  - Only one of two copies holding the same code can spend it (returns `true` for one, `false` for the other).
  - A code spent by another copy does not come back when a stale copy persists.
  - A copy is settled after spending, so its next persist does not resend the list.

## Relationships
- `../../friends/account` (`accountUserService`): the unit under test. The tests call `findByIdWithCredentials`, `claimTotpStep`, `persistTwoFactorMethods`, `spendBackupCode` and `markSessionsEnded`.
- `src/modules/users/tests/factories.ts`: `createUser` seeds accounts. `userRepository` is imported there too, but the visible part of the file doesn't use it.
- `src/modules/users/model.ts`: provides the `TwoFactorMethodRecord` and `UserDocument` types.
- `src/infrastructure/persistence/versioning.ts`: `versionOf` is used to assert that the document version does not change.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`, imported through the `@tests` alias.
- `src/modules/users/repository.ts`: not imported in the visible part of the file, which does import `userRepository` from the factories module.

## Notes
- Concurrency is simulated sequentially. The test holds several loaded copies and writes them one after another, so there is no real parallelism.
- Persisting two-factor methods deliberately does not count as an edit of the account. The version and `updatedAt` stay unchanged, even when a real change is written.
- `Types` is imported from mongoose, but the visible part of the file doesn't use it.
