---
source: src/modules/notes/asyncapi.webhooks.yaml
generated_at: 2026-12-19T04:40:32.652113+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/asyncapi.webhooks.yaml

## Purpose
An AsyncAPI fragment declaring the notes module's single outbound webhook event, `note.published`. It is not a standalone document. It is merged into the `webhooks` section of the main contract only while the notes module exists, so deleting the module removes its events from the contract and from `GET /webhooks/events`.

## Key elements
- **Channel `note.published`**: address `note.published`, marked `x-read-rule: public`. It uses the `#/servers/subscriberEndpoint` server and carries the `NotePublishedEvent` message.
- **Operation `webhookNotePublished`**: `action: send` on that channel. It is one-to-one with the `note.published` domain event and fires each time a note moves to `published`, including after being archived and restored.
- **Message `NotePublishedEvent`**: headers are `WebhookHeaders`. The payload is `NotePublishedEnvelope`.
- **Schema `NotePublishedEnvelope`**: the Standard Webhooks envelope `{ type, timestamp, data }`. `type` is an enum with the single value `note.published`, `timestamp` is a date-time string, and `data` is `NotePublishedPayload`. No additional properties are allowed.
- **Schema `NotePublishedPayload`**: requires `noteId` (a `#/components/schemas/Id` ref) and `title` (a string, the fallback-language title). No additional properties are allowed.

## Relationships
- The operation description says it maps one-to-one to the `note.published` domain event, which is presumably declared in the neighbor `asyncapi.domain-events.yaml`. This file does not show that link directly.

## Notes
- The `$ref`s (`#/servers/subscriberEndpoint`, `#/components/schemas/WebhookHeaders`, `#/components/schemas/Id`) are declared outside this file, so it only resolves after bundling and is not valid on its own.
- The payload is minimal (`noteId` and `title`). Adding fields means editing `NotePublishedPayload`, whose `additionalProperties: false` rejects anything undeclared.
