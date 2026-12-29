---
source: src/modules/users/asyncapi.domain-events.yaml
source_sha256: 2941ec653eebc98fffd8e01f3ef9a9651e9518fc92b28e08e00f1b2e032b303b
context_sha256: 152021c868c295f3ae3f49650faab96dab10aec2e74f1876d127e9f52f10bf3c
generated_at: 2026-12-29T06:34:08.308194+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/asyncapi.domain-events.yaml

## Purpose
An AsyncAPI fragment (not a full document) declaring the domain events the `users` module emits. Per its header comment, it is merged into the `domain-events` section in `shared/contracts/asyncapi.domain-events.yaml` and is backend-only. It defines the channels, send operations, message wrappers and payload schemas for each event.

## Key elements
All eight events use `x-transport: outbox`. Each has a channel (`domain.user.<name>`, with address `user.<name>`), a `send` operation (`domainUser<Name>`), a message (`User<Name>DomainEvent`) and a payload schema (`User<Name>DomainEventPayload`).

- `setup_requested`: an admin created a user with no password and asked for a setup to be queued instead (see `userService.create`). Subscriber: `account`. Payload: `userId`.
- `deactivated`: an admin banned an account (`active` true → false). Subscribers: `account` purges its one-time links, and `api-keys` notifies the people who manage the account's keys. Payload: `userId`.
- `deletion_canceled`: staff restored an account that was scheduled for erasure. Subscriber: `account`. Payload: `userId` and `canceledAt` (ISO string). `canceledAt` is when the cancellation happened, not when the handler runs, and the erasure ledger dates its row by it.
- `erased`: an account was hard-deleted, in the erasure transaction itself. `users` subscribes to its own event and asks the analytics provider to forget the account id (GDPR Art. 17). Payload: `userId`.
- `profile_changed`: a personal-data field was rectified. Payload: `userId` and `changed`, an array of field names from the enum `username`, `email`, `phone`, `website`, `imageUrl` (titled `UserChangedField`). The `user.updated` webhook carries it (GDPR Art. 19), and in-process listeners in other modules may act on it.
- `role_changed`: an account gained or lost a staff role. Subscriber: `api-keys`, which notifies key managers when the owner no longer holds the rules a key was created with. Payload: `userId`.
- `deletion_scheduled`: an owner asked for their own deletion, and the account was locked. Subscriber: `api-keys`. Keys keep working during the grace period, and key managers are told the owner is leaving. Payload: `userId`.
- `removed`: an account was soft-deleted by staff, by the inactivity reaper, or by the lock of an address that was never confirmed. Subscriber: `api-keys`. Keys keep working, and key managers are told the owner is gone. Payload: `userId`.

## Relationships
- `src/modules/users/module.ts` is the owning module and the emitter of these events. The `erased` event is also consumed inside `users`.
- `src/modules/api-keys/module.ts` is the module named as the subscriber for `deactivated`, `role_changed`, `deletion_scheduled` and `removed`.
- `account` is named as a subscriber (setup, deactivation, deletion cancellation) but is not among the graph neighbors.

## Notes
- Every payload schema sets `additionalProperties: false`, so adding a field requires a schema change.
- `profile_changed` carries field names only, never values. The description gives the reason: the outbox row is kept and the delivery log is replayable.
- Event descriptions say each is committed with the write that caused it (the save, or the erasure transaction).
- Several channel descriptions are longer than the matching operation `summary`, which repeats only the first part.
