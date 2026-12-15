---
source: src/modules/notes/asyncapi.domain-events.yaml
source_sha256: 24225413f9737f5f4c347564fd8c8898b708ec4cdce0e642de004de6735df2e9
context_sha256: 7d38c182ffe7cfb3585daaa11dc8076d7c60ba7533928db570eb78c6fc60e048
generated_at: 2026-12-14T11:57:19.550681+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/asyncapi.domain-events.yaml

## Purpose
AsyncAPI fragment describing the domain events the note module emits. It is merged into the `domain-events` section of `shared/contracts/asyncapi.domain-events.yaml`, is backend-only, and is a fragment rather than a standalone document.

## Key elements
- **Channel `domain.note.published`**: address `note.published`. It fires when a note moves to `published`, either for the first time or after being archived. It is marked `x-transport: outbox` and carries the `NotePublishedDomainEvent` message.
- **Operation `domainNotePublished`**: `action: send` on that channel, so the module publishes the event.
- **Message `NotePublishedDomainEvent`**: titled "Note published". Its payload is `NotePublishedDomainEventPayload`.
- **Schema `NotePublishedDomainEventPayload`**: an object with required string fields `noteId`, `userId` and `title`. `additionalProperties` is `false`.

## Relationships
- Sits beside `asyncapi.webhooks.yaml` and `openapi.yaml` in the notes module. These are the module's other contract files, covering webhooks and the HTTP API.
- The `$ref`s (`#/channels/...`, `#/components/...`) resolve only after the merge into the shared `domain-events` document. The fragment does not resolve them on its own.

## Notes
- The `outbox` transport marker suggests events are published through an outbox. The file does not describe the mechanism.
- The payload is closed (`additionalProperties: false`). Adding a field means updating both `properties` and, where needed, `required`.
