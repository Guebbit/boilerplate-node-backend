---
source: src/modules/notes/asyncapi.domain-events.yaml
source_sha256: 24225413f9737f5f4c347564fd8c8898b708ec4cdce0e642de004de6735df2e9
context_sha256: 7d38c182ffe7cfb3585daaa11dc8076d7c60ba7533928db570eb78c6fc60e048
generated_at: 2026-12-29T06:30:25.323997+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/asyncapi.domain-events.yaml

## Purpose
AsyncAPI fragment declaring the domain events the note module emits. It is not a standalone document: per its header comment, it is merged into the `domain-events` section of `shared/contracts/asyncapi.domain-events.yaml` and is backend-only. Currently it defines a single event, fired when a note becomes `published`.

## Key elements
- **Channel `domain.note.published`**: address `note.published`. It fires when a note moves to `published`, either for the first time or after being archived. It is tagged `x-transport: outbox` and carries one message, `NotePublishedDomainEvent`.
- **Operation `domainNotePublished`**: `action: send` on that channel, referencing the channel's `NotePublishedDomainEvent` message.
- **Message `NotePublishedDomainEvent`** (title "Note published"): its payload is `NotePublishedDomainEventPayload`.
- **Schema `NotePublishedDomainEventPayload`**: an object with required string fields `noteId`, `userId` and `title`. `additionalProperties` is `false`.

## Relationships
- `src/modules/notes/asyncapi.webhooks.yaml` and `src/modules/notes/openapi.yaml` are sibling contract files in the same module. The listed content has no `$ref` or other link to either one. All `$ref`s here are internal (`#/channels/...`, `#/components/...`).
- It is merged into `shared/contracts/asyncapi.domain-events.yaml`. The internal `$ref`s resolve against the merged document.

## Notes
- Because this is a fragment, the `$ref`s only resolve after merging.
- The `outbox` transport marker (`x-transport`) is a custom extension.
- The payload is strict. Adding fields requires updating the schema, because `additionalProperties: false` rejects unknown properties.
