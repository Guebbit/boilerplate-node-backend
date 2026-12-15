---
source: src/modules/users/tests/integration/service.test.ts
source_sha256: 70bc059ae5460c3836ab507450409b9dc0251d97f8fb94571f62a77beacb6246
context_sha256: 559e8f61f477e5d0f64fc934755427b0be51ed80dca130553891c78675c3e31b
generated_at: 2026-12-14T12:29:40.088858+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/service.test.ts

## Purpose
Integration tests for `userService` (validation, search, and the admin create/update/delete flows). They run against the in-memory Mongo that `setupTestDb` provides, with the audit port, analytics emitter and image store mocked.

## Key elements
- **Module mocks**
  - `@infrastructure/observability/audit` is replaced by `auditPortMock()` from `@tests/ports`.
  - `emitAnalyticsEvent` is swapped for a plain `jest.fn()`. The rest of the analytics module stays real.
  - `imageStore.remove` is stubbed to resolve `true`. `applyImageWriteback` stays real.
  - The mocked `imageStore` is retrieved with `jest.requireMock` so cases can assert on removals.
- **`setupTestDb()`**: sets up the in-memory database for the suite.
- **`expectCreated(...)`**: wraps `userService.create`, asserts `success`, and returns the created `UserDocument`.
- **`seedActiveAndDeleted()`**: seeds three accounts so that `active` and `deletedAt` disagree: enabled, disabled, and deleted-but-active.
- **`describe('userService.search')`**
  - Default pagination.
  - Filters by text, email (case-insensitive), username and `active`.
  - Pagination and meta, including the empty collection.
  - Phone decryption through `presentAccount` on lean results.
- **`describe('userService.getById')`**
  - Returns a real Mongoose document for an existing user.
  - Returns `undefined` for an unknown or missing id.
- **`describe('userService.create')`**
  - Returns the created document.
  - Returns 201 and logs `Post-commit step failed: image enqueue.` when the image hand-off fails after commit.
  - Records no terms acceptance for admin-created users.
  - Grants the requested role via a membership (checked with `accessService.rolesOf`).
  - Lets a moderator create a plain customer who holds no role.
  - Further cases exist, but the rest of the file is not covered here.

## Relationships
- `@kernel/permissions` (`systemCallerContext`) and `@tests/callers` (`callerContextAs('admin')`) supply caller contexts. Create calls use an admin caller because a real route guard would already have enforced `create:User`.
- `@modules/access` (`accessService`) and `@modules/access/tests/factories` (`seedMembership`) check and seed role memberships. `DEPLOYMENT_TENANT_ID` from `@kernel/access/tenant` scopes the role lookup.
- `@infrastructure/observability/audit` and `@infrastructure/observability/analytics` are mocked and observed with `observePort`, using `usersAuditActions` and `usersAnalyticsEvents`.
- `@kernel/events` (`markDomainEventsWired`, `onDomainEvent`, `resetDomainEvents`) and `@kernel/outbox` (`outboxEventModel`, `relayOutbox`, `settleOutboxNudges`) are imported to cover domain events and the outbox. `USER_SETUP_REQUESTED` comes from the users events module.
- `../../erasure-registry` (`personalDataErasers`, `setPersonalDataErasers`) and the `PersonalDataSubject` type from `@kernel/registry` are used for the personal-data erasure tests.
- `@infrastructure/adapters/logger` supplies the `logger`, whose `error` method is spied on to assert post-commit failure logging.
- `@infrastructure/http/response` supplies the `ResponseSuccess`/`ResponseReject` envelope types.
- The file also imports `userRepository`, `presentAccount`, `accountUserService`, the `remove` service, the `createUser` factory and the `UserDocument` type.

## Notes
- The audit and analytics ports must be mocked as plain `jest.fn()` exports. `observePort` can only clear and hand out a plain `jest.fn()`, not the real non-configurable export (see `tests/support/ports.ts`).
- `search()` takes the `.lean()` path, so `presentAccount` receives a plain object there, not a hydrated document.
- The `active` filter is independent of soft deletion. A deleted account with `active: true` still matches `active: true`.
- A customer is derived from `verifiedAt`, not granted, so creating one writes no membership.
