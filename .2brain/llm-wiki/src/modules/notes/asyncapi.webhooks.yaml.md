---
source: src/modules/notes/asyncapi.webhooks.yaml
source_sha256: e8b7a2dd22faafdfbe2cfdb4d106369ca80b3bd2a050636aa695739742c4d47d
context_sha256: a068c83d6d36541e818f762d340b211300ee8bcbe4dc96f9d46c42ae7e63a29e
generated_at: 2026-12-25T00:22:56.102307+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/asyncapi.webhooks.yaml

## Purpose
AsyncAPI fragment declaring the `notes` module's single outbound webhook, `note.published`. It isn't a standalone document. It is merged into the `webhooks` section of the bundled contract only while the notes module exists, so deleting the module removes its events from the contract. Each event uses the Standard Webhooks envelope `{ type, timestamp, data }`.

## Key elements
- **`channels.note.published`**: address `note.published`, marked `x-read-rule: public`. It is delivered to `#/servers/subscriberEndpoint` and carries the `NotePublishedEvent` message.
- **`operations.webhookNotePublished`**: `action: send` on that channel. It maps one-to-one to the `note.published` domain event. It fires each time a note moves to `published`, including after being archived and brought back.
- **`components.messages.NotePublishedEvent`**: titled "Note published". Its headers are `WebhookHeaders` and its payload is `NotePublishedEnvelope`.
- **`components.schemas.NotePublishedEnvelope`**: requires `type` (enum `note.published`, titled `NotePublishedEventType`), `timestamp` (date-time) and `data`. `data` is a `NotePublishedPayload`. Extra properties are not allowed.
- **`components.schemas.NotePublishedPayload`**: requires `noteId` (a `#/components/schemas/Id`) and `title` (the fallback-language title). Extra properties are not allowed.

## Relationships
- **`src/modules/webhooks/asyncapi.yaml`**: declares the things this fragment refs but doesn't define, namely `#/servers/subscriberEndpoint` and `#/components/schemas/WebhookHeaders`. `#/components/schemas/Id` is also referenced here but not defined in this file.
- **`src/modules/notes/asyncapi.domain-events.yaml`**: the operation is described as one-to-one with the domain event of the same name. The domain event is documented in that file, not here.

## Notes
- The `$ref`s only resolve after bundling, so the file is not valid on its own.
- The header comment says a bundler script merges this fragment into the `webhooks` section, that `GET /webhooks/events` lists the event only while the module is registered, and that the module's `publicEvents` is what actually fires it.
- Adding another notes webhook means adding a channel, an operation, a message and its schemas here, following this pattern.
