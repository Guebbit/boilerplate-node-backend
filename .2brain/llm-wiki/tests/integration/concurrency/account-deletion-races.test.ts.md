---
source: tests/integration/concurrency/account-deletion-races.test.ts
source_sha256: 6586fdf6748cd8e85cdaf5a396a7b7e383b3c23377b921ed1ee61bd84f54f687
context_sha256: 9132247c7137e1b43bb685fadab8ed16d80e62360060c8a93b319ce0ec89fa5f
generated_at: 2026-12-14T13:06:47.298311+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/concurrency/account-deletion-races.test.ts

## Purpose
Integration test for a race between two operations on a self-deleted account sitting at the edge of its grace period: the purge (`eraseScheduledDeletion`) and the owner's restore (`restoreOwnAccount`). It simulates two app nodes with disagreeing clocks, where the restore node still sees the grace running and the purge node sees it over. It asserts that each account ends up either erased or restored, never both and never an error.

## Key elements
- `setupTestDb()`: sets up the test database for the suite.
- `beforeEach` / `afterEach`: registers `accountModule` and `usersModule`, then calls `resetDomainEvents()` after each test.
- `onTheEdge(index)`: creates a user with `deletedAt` one day ago, `deletedBy: 'owner'` and `purgeAt` one second in the past. It returns `{ user, purgeAt }`.
- Test `gives each account to exactly one of them`:
  - Creates `RACE_SIZE` edge accounts.
  - For each account, runs both operations concurrently with `Promise.allSettled`:
    - `accountUserService.eraseScheduledDeletion(user, systemCallerContext('User'), new Date())`.
    - `accountUserService.restoreOwnAccount(user, purgeAt - 1ms, session)`, run inside `withTransaction`.
  - Asserts both promises are fulfilled.
  - Asserts the erase result and the restore result differ (`erasedOk !== restoredOk`).
  - Asserts `userRepository.findById` returns `null` exactly when the erase result is true.

## Relationships
- `@kernel/registry`, `@modules/account/module`, `@modules/users/module`: modules registered before each test.
- `@kernel/events`: `resetDomainEvents` cleans up between tests.
- `@kernel/permissions`: `systemCallerContext('User')` supplies the caller context for the purge.
- `@modules/users/friends/account`: `accountUserService` is the system under test.
- `@modules/users/tests/factories`: `createUser` seeds accounts, and `userRepository` checks the final state.
- `@infrastructure/runtime/database`: `withTransaction` supplies the session for the restore.
- `@tests/race`: provides `RACE_SIZE`.
- `@tests/setup-test-db`: provides `setupTestDb`.

## Notes
- The file's header comment says the purge claims a row with `purgeAt <= now` as the first write of its erase transaction, and that a restore matches only `purgeAt > now`. With a single clock the two can never both match.
- The clock skew is simulated by passing the restore a time 1 ms before `purgeAt`, while the purge uses the real current time.
- The test treats the boolean return values as "did this operation win", and `erased` is also compared with `stored === null`. A rejection from either operation fails the test.
