---
source: src/modules/users/tests/unit/public-events.test.ts
source_sha256: e99967e32fe65a22c8aff0d25da8b8d6ce9a95a94ff859d904fa270ec024cfbe
context_sha256: 0c5b164ae1d49907f415a02bbcc1fc1d8b23a8218e42c5ddefce21694faf725a
generated_at: 2026-12-14T12:31:45.879820+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/unit/public-events.test.ts

## Purpose
Unit tests for the users module's public webhook events. They check that the module manifest's projection turns internal domain events into the public event name and payload that subscribers see. The payload carries ids only, never personal values.

## Key elements
- **`describe('the users module’s public events')`**: the only test suite in the file.
- **Erased test**: projects a `USER_ERASED` payload `{ userId: 'u1', email: 'a@b.c' }`. It expects `{ eventType: 'user.erased', data: { userId: 'u1' } }`, so the email is dropped.
- **Profile-changed test**: projects a `USER_PROFILE_CHANGED` payload `{ userId: 'u1', changed: ['email'] }`. It expects `{ eventType: 'user.updated', data: { userId: 'u1', changed: ['email'] } }`. Only the names of the changed fields are exposed, not their values.

## Relationships
- **`src/modules/users/module.ts`**: supplies the default export `usersModule`, the module manifest under test. Its `publicEvents` entries are looked up by event constant and their `toPublicEvent` is called.
- **`src/modules/users/events.ts`**: supplies the `USER_ERASED` and `USER_PROFILE_CHANGED` constants, which are used as keys into the manifest's `publicEvents`.
- **`tests/support/stub.ts`**: supplies `asStub` (imported as `@tests/stub`). It builds the partial domain-event inputs.

## Notes
- Inputs are built with `asStub<never>(...)`. A comment in the file explains that `toPublicEvent` takes `never` so a single registry can hold every module's projections.
- The erased test passes an `email` on purpose, to confirm it doesn't appear in the output.
- The public event names (`user.erased`, `user.updated`) differ from the internal event constants.
