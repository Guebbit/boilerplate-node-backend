---
source: src/modules/users/tests/integration/profile-changed-announce.test.ts
source_sha256: 850330874b3056a19af972b415dd0d2b21a1e0405309bbf488bf13aac699e21b
context_sha256: c107bcca8194e266c47c6ec2c59bf59f5c8b08302ff7c7f2cc023a4fe8a5dbb6
generated_at: 2026-12-14T12:28:18.087482+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/profile-changed-announce.test.ts

## Purpose
Integration tests for the `user.profile_changed` outbox event, which backs the `user.updated` webhook. They check that the event is written in the same transaction as a real profile change, that no event is written for a no-op, and that the event never contains field values.

## Key elements
- `setupTestDb()`: sets up the test database for the suite.
- `changedRows()`: returns the plain outbox rows named `user.profile_changed`.
- `payloads()`: returns the payload of each of those rows, in order.
- Test cases in the `user.profile_changed` suite:
  - **Admin edit:** `userService.updateById` with an admin caller writes one event whose payload lists `changed: ['username', 'website']`. The row's `aggregateId` is the user id.
  - **Owner edit:** `accountUserService.updateOwnProfile` writes an event with `changed: ['phone']`.
  - **Same values resent:** no new event. Only the first phone set is recorded, even though the stored phone text differs because of its random IV.
  - **Clearing an unreadable phone:** the phone was encrypted with another account's AAD (`phoneAad('another')`). Clearing it still writes an event.
  - **Clearing a phone that was never set:** no event.
  - **Preference-only change:** a `locale` update writes no event.
  - **Email change:** `applyEmailChange` and `restorePreviousEmail`, each run in `withTransaction`, write two events, each with `changed: ['email']`.
  - **No values:** the serialized rows do not contain the new username, the phone number or the email address.

## Relationships
- `@kernel/outbox` (`outboxEventModel`): the model the tests query to inspect the events.
- `@modules/users/services` (`userService`): the admin update path, `updateById`.
- `../../friends/account` (`accountUserService`): the owner's own edit (`updateOwnProfile`) and the email-change flow (`applyEmailChange`, `restorePreviousEmail`).
- `../../model` (`userModel`, `phoneAad`): loads and directly modifies users, and supplies the AAD used to seal a phone for another account.
- `@infrastructure/security/pii-encryption` (`encryptPii`): seals the phone for the unreadable-phone case.
- `@infrastructure/runtime/database` (`withTransaction`): provides the session for the email-change calls.
- `@modules/users/tests/factories` (`createUser`): creates the users under test.
- `@tests/callers` (`callerContextAs`): builds the admin caller context.
- `@tests/setup-test-db`: the source of `setupTestDb`.

## Notes
- The tests rely on the service layer for change detection. The no-op case works because a phone compares by its decrypted value, not its stored ciphertext.
- Every assertion starts from an empty outbox for `user.profile_changed`. The expected counts assume nothing else writes that event during `createUser`.
