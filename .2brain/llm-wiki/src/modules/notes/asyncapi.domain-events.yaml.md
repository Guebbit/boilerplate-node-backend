---
source: src/modules/notes/asyncapi.domain-events.yaml
source_sha256: 24225413f9737f5f4c347564fd8c8898b708ec4cdce0e642de004de6735df2e9
context_sha256: 06ddc1d479299a7f39546619e7eaa1e8a82e13e08b052f969fe15f90f21ba2eb
generated_at: 2026-12-14T08:11:36.867748+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/asyncapi.domain-events.yaml

## Purpose
An AsyncAPI fragment (not a standalone document) declaring the domain events the note module emits. Per its header comment, it is merged into the `domain-events` section of `shared/contracts/asyncapi.domain-events.yaml` and is backend-only.

## Key elements
- **Channel `domain.note.published`**: address `note.published`, transport marked `x-transport: outbox`. Fires when a note moves to `published`, either for the first time or after being archived. Carries the `NotePublishedDomainEvent` message.
- **Operation `domainNotePublished`**: `action: send` on that channel, referencing the channel's `NotePublishedDomainEvent` message.
- **Message `NotePublishedDomainEvent`** (title "Note published"): its payload is `NotePublishedDomainEventPayload`.
- **Schema `NotePublishedDomainEventPayload`**: an object with required string fields `noteId`, `userId` and `title`. `additionalProperties: false`, so no other fields are allowed.

## Relationships
- Sibling of `src/modules/notes/asyncapi.webhooks.yaml` in the same module. Both appear to be per-module AsyncAPI fragments, but this file contains no references to it. This one covers backend-only domain events.

## Notes
- Because it is a fragment, the `$ref`s (`#/components/...`, `#/channels/...`) resolve only after it has been merged into the shared contract.
- The `outbox` transport indicates the event is published via an outbox rather than sent directly. The file does not say how the outbox works.
