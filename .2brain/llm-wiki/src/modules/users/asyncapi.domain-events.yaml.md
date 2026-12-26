---
source: src/modules/users/asyncapi.domain-events.yaml
source_sha256: 5a16e45b4b31f2734465c256b610ec420506a37bf7ba2720735185d862f910af
context_sha256: b1669aaa3ca2e03a905f069e3a9c5befaf3a36a8b8e6225ccf9c0b9ea64153ba
generated_at: 2026-12-25T00:32:10.426063+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/asyncapi.domain-events.yaml

## Purpose
An AsyncAPI fragment (not a full document) declaring the domain events the `users` module emits. Per its header, it is merged into the backend-only `domain-events` section of `shared/contracts/asyncapi.domain-events.yaml`. It is the contract for each event's channel, send operation, message and payload schema.

## Key elements
All eight events use `x-transport: outbox`, and every entry under `operations` is `action: send`. Each channel has a matching entry under `operations` and `messages`.

- `domain.user.setup_requested` (`domainUserSetupRequested`): an admin created a user with no password and asked for one to be queued (see `userService.create`). Payload: `userId`.
- `domain.user.deactivated` (`domainUserDeactivated`): an admin banned an account (`active: true` → `false`), committed with the save that ended its sessions. Payload: `userId`.
- `domain.user.deletion_canceled` (`domainUserDeletionCanceled`): staff restored an account its owner had scheduled for erasure. Payload: `userId`, `canceledAt` (ISO string, the time it happened, not the handler run time).
- `domain.user.erased` (`domainUserErased`): an account was hard-deleted, emitted in the erasure transaction itself. Payload: `userId`.
- `domain.user.profile_changed` (`domainUserProfileChanged`): a personal-data field was rectified. Payload: `userId` and `changed`, an array of the `UserChangedField` enum (`username`, `email`, `phone`, `website`, `imageUrl`).
- `domain.user.role_changed` (`domainUserRoleChanged`): an account gained or lost a staff role. Payload: `userId`.
- `domain.user.deletion_scheduled` (`domainUserDeletionScheduled`): an owner asked for their own deletion, committed with the save that locked the account. Payload: `userId`.
- `domain.user.removed` (`domainUserRemoved`): an account was soft-deleted by staff or the inactivity reaper. Payload: `userId`.

Under `components`, `messages` are named `User<Event>DomainEvent` and schemas `User<Event>DomainEventPayload`. All schemas set `additionalProperties: false`.

## Relationships
Subscribers named in the channel descriptions:
- **`src/modules/account`** owns tokens, one-time links and outbound email. It subscribes to:
  - `setup_requested`
  - `deactivated`, where it purges the one-time links
  - `deletion_canceled`, where it drops the restore link and tells the owner
- **`src/modules/api-keys`** tells the people who manage keys when:
  - the key-creating account is deactivated
  - an owner loses a staff role (`role_changed`)
  - an owner schedules deletion (`deletion_scheduled`)
  - an owner is soft-deleted (`removed`)
- **`users` itself** subscribes to `erased`, asking the analytics provider to forget the account id (GDPR Art. 17).
- **`src/modules/users/asyncapi.webhooks.yaml`**: the `profile_changed` description says a webhook carries it (GDPR Art. 19). That webhook is presumably defined in this sibling file, but this fragment doesn't reference it directly.
- **`src/modules/users/openapi.yaml`**: it appears alongside this file as the module's HTTP contract. The fragment itself doesn't reference it.

## Notes
- Events are committed with the write that caused them (the outbox pattern). The outbox row is kept and the delivery log is replayable.
- `profile_changed` carries field names only, never values. This keeps the kept outbox row free of personal data.
- `deletion_canceled.canceledAt` is when the cancellation happened. The erasure ledger dates its row by it.
- `removed` and `deletion_scheduled` are separate events. Soft-delete by staff or the reaper is distinct from owner-requested deletion.
