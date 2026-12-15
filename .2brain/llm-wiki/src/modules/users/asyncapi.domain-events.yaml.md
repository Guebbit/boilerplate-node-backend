---
source: src/modules/users/asyncapi.domain-events.yaml
source_sha256: 9799a687fea91ec50ec82d5314d3ec615f851044af3be01a4b2db9460d01d020
context_sha256: 24a558391669cea5867cdd4de87be5a4ed011417c38e130f99ed9f0a0d36d3da
generated_at: 2026-12-14T12:15:04.765889+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/asyncapi.domain-events.yaml

## Purpose
AsyncAPI fragment declaring the domain events the `users` module emits. It is merged into the `domain-events` section of `shared/contracts/asyncapi.domain-events.yaml` and is backend-only. It is a fragment, not a standalone document.

## Key elements
All five events use `x-transport: outbox` and have a `send` operation. Each has a channel, a message and a payload schema (`additionalProperties: false`).

| Channel (address) | Operation | Meaning | Payload |
|---|---|---|---|
| `domain.user.setup_requested` (`user.setup_requested`) | `domainUserSetupRequested` | An admin created a user with no password and asked for a setup queued up instead (see `userService.create`). `account` is the subscriber. | `userId` |
| `domain.user.deactivated` | `domainUserDeactivated` | An admin banned an account (`active: true` → `false`). It is committed with the save that ended the account's sessions. `account` is the subscriber and purges the one-time links. | `userId` |
| `domain.user.deletion_canceled` | `domainUserDeletionCanceled` | Staff restored an account that its owner had scheduled for erasure. `account` drops the restore link and notifies the owner. | `userId`, `canceledAt` (string, ISO) |
| `domain.user.erased` | `domainUserErased` | An account was hard-deleted, committed in the erasure transaction. `users` is its own subscriber and asks the analytics provider to forget the account id (GDPR Art. 17). | `userId` |
| `domain.user.profile_changed` | `domainUserProfileChanged` | A personal-data field was rectified. | `userId`, `changed[]` |

- `changed` is an array of the enum `UserChangedField`: `username`, `email`, `phone`, `website`, `imageUrl`.
- Message names are `User<Event>DomainEvent`, and each has a matching `...Payload` schema under `components`.

## Relationships
- `src/modules/users/asyncapi.webhooks.yaml` is a sibling fragment in the same module. This file does not reference it directly, and the only related mention here is the `profile_changed` description, which says a webhook carries that event (GDPR Art. 19).
- The descriptions name `account` as subscriber of three events (`setup_requested`, `deactivated`, `deletion_canceled`). They name `users` as subscriber of `erased`. In-process listeners in other modules may act on `profile_changed`.

## Notes
- Events are committed with the originating write (outbox), so they exist exactly when the change does.
- `profile_changed` carries field names only, never values. The outbox row is kept and the delivery log is replayable.
- `canceledAt` is when the cancellation happened, not when the handler runs. The erasure ledger dates its row by it.
- `canceledAt` is typed as a plain `string`, with no `format` declared.
