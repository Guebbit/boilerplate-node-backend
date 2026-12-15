---
source: src/modules/users/tests/integration/figures.test.ts
source_sha256: e24f63c0058f5af07096e6b3bb0779122e6417c0b183c202bc5c9d945ba9013e
context_sha256: 8ad8889e9ff6e201d85eb938ffc9b294f5bccb542dec4b842ecd58eafa0a6803
generated_at: 2026-12-14T12:27:26.216427+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/figures.test.ts

## Purpose
Integration test for the single "figure" the `users` module contributes to the observability overview: `users.total`, the count of live (not soft-deleted) accounts. It checks both which figures the module declares and what the total counts against a real test database.

## Key elements
- `setupTestDb()` is called at the top level to prepare the test database for the suite.
- Test `declares exactly users.total` resolves figures from `[usersModule]` and asserts the keys equal `['users.total']`.
- Test `counts live accounts, ...` gets the `users.total` function from `resolveFigures([usersModule])`. It checks the total is `0` on an empty DB, then creates five users and expects `3`:
  - Counted: a verified user, a disabled user (`active: false`), and an unverified user.
  - Not counted: a user reaped by `reaper` (`deletedAt` and `deletedBy: 'reaper'`), and an owner-scheduled deletion (`deletedAt`, `deletedBy: 'owner'`, future `purgeAt`).

## Relationships
- `@kernel/registry` (`src/kernel/registry.ts`): provides `resolveFigures`, which turns a list of modules into a map of figure name to async total function.
- `src/modules/users/module.ts`: the default export `usersModule` is the module under test, and it declares the figure.
- `src/modules/users/tests/factories.ts`: `createUser` inserts users with the given email, `verifiedAt`, `active`, `deletedAt`, `deletedBy` and `purgeAt`.
- `tests/support/setup-test-db.ts` (imported as `@tests/setup-test-db`): provides `setupTestDb`.

## Notes
- "Live" means `deletedAt` is unset. Disabled and unverified accounts still count.
- Any `deletedAt` stamp excludes a user, whether it came from the reaper or from an owner-scheduled deletion.
- The first test pins the figure list to exactly one key, so adding another users figure will fail it until the test is updated.
