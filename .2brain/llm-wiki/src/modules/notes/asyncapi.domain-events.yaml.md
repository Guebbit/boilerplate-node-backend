---
source: src/modules/notes/asyncapi.domain-events.yaml
source_sha256: 24225413f9737f5f4c347564fd8c8898b708ec4cdce0e642de004de6735df2e9
context_sha256: 06ddc1d479299a7f39546619e7eaa1e8a82e13e08b052f969fe15f90f21ba2eb
generated_at: 2026-12-25T00:22:44.960630+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/asyncapi.domain-events.yaml

## Purpose
An AsyncAPI fragment (not a full document) declaring the domain events the note module emits. Per its header comment, it is merged into the `domain-events` section of `shared/contracts/asyncapi.domain-events.yaml` and is backend-only.

## Key elements
- **Channel `domain.note.published`**: address `note.published`. It fires when a note moves to `published`, either for the first time or after being archived. It has `x-transport: outbox` and carries one message, `NotePublishedDomainEvent`.
- **Operation `domainNotePublished`**: `action: send`. It points at the channel above and references the channel's `NotePublishedDomainEvent` message.
- **Message `NotePublishedDomainEvent`** (`components.messages`): titled "Note published". Its payload is `NotePublishedDomainEventPayload`.
- **Schema `NotePublishedDomainEventPayload`**: an object with required string fields `noteId`, `userId` and `title`. `additionalProperties` is `false`.

## Relationships
- The listed graph neighbor is `src/modules/notes/asyncapi.webhooks.yaml`, which sits beside this file in the notes module. The content shown has no reference to it, so no direct interaction is visible.
- The `$ref`s in this file are all internal (`#/channels/...`, `#/components/...`), so it depends on no other file by reference.

## Notes
- The header comment says the file is merged into `shared/contracts/asyncapi.domain-events.yaml`. It is a fragment, so the `$ref`s resolve only after merging.
- The payload schema is closed (`additionalProperties: false`). Any new payload field must be added to both `properties` and, if mandatory, `required`.
- `x-transport: outbox` is a custom extension. The file does not say how it is interpreted.
