---
source: src/modules/users/tests/integration/minimise.test.ts
source_sha256: 0ce8e649a63ef10743174eaa0fe8598e8a2200a775a7bf63ad0284473aa4cc52
context_sha256: d42668030935d332b691e42fa50950ffc298be34a71167b8b91fb3147ab31900
generated_at: 2026-12-14T12:28:02.831951+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/minimise.test.ts

## Purpose
Integration test for inactivity minimisation, run through the real module wiring. It checks that an account quiet past the cutoff has every registered module's `minimise` hook run for it, keeps its login, and is stamped with `inactivityMinimisedAt`. A later run then skips it until it has been active and quiet again.

## Key elements
- `setupTestDb()`: sets up the test database for the suite.
- `LONG_AGO` / `daysAgo(days)`: date helpers for backdating and for building the cutoff.
- `makeInactive(id, extra)`: backdates `createdAt` through `userModel.updateOne`. It uses `overwriteImmutable: true` and `timestamps: false`, and can set extra fields such as `active` or `lastActiveAt`.
- `minimised` / `recorderModule`: a stand-in `AppModule` whose `personalData` `minimise` hook records the user IDs it was called for.
- `isMinimised(userId)`: checks whether `inactivityMinimisedAt` exists on the account.
- `inactiveCustomer(name)`: creates a customer with `createUser` and backdates it.
- Test cases, all calling `accountUserService.minimiseInactiveBefore(daysAgo(30))`:
  - Hooks run and the email is kept.
  - A banned (`active: false`) account is minimised too.
  - A rerun is a no-op (`{ minimised: 0, failed: 0 }`).
  - An active account is untouched.
  - An account that comes back and goes quiet again is minimised a second time.
  - A failing hook leaves the account unstamped (`{ minimised: 0, failed: 1 }`), so the next run retries it.

## Relationships
- `src/kernel/registry.ts`: `registerModules` is called in `beforeEach` with `accountModule`, `usersModule` and `recorderModule`. The failure test re-registers `usersModule` with a rejecting `failing` module.
- `src/kernel/events.ts`: `resetDomainEvents` runs in `afterEach` to clear event state.
- `src/modules/account/module.ts` and `src/modules/users/module.ts`: the real modules, registered so their hooks are part of the run.
- `src/modules/users/friends/account.ts`: provides `accountUserService`, whose `minimiseInactiveBefore` is the code under test.
- `src/modules/users/model.ts`: `userModel` is used directly to backdate accounts and to check the marker.
- `src/modules/users/tests/factories.ts`: `createUser` seeds the accounts. `userRepository` is also imported from this file and used to confirm the email survives.
- `src/modules/users/repository.ts`: no direct import in this file.
- `tests/support/setup-test-db.ts`: supplies `setupTestDb`.

## Notes
- The "came back and went quiet again" test sets `lastActiveAt` to about 100 days ago and `inactivityMinimisedAt` to 200 days ago. This puts the activity after the previous stamp but still before the cutoff.
- The failure result counts the account under `failed` and does not stamp it.
