---
source: src/modules/notes/asyncapi.webhooks.yaml
generated_at: 2026-12-19T06:22:04.709304+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/asyncapi.webhooks.yaml

## Purpose
AsyncAPI fragment declaring the notes module's single outbound webhook, `note.published`. It exists so the notes module owns its webhook contract. The event is documented in the bundled AsyncAPI document only while the module exists.

## Key elements
- **Channel `note.published`**: address `note.published`, marked `x-read-rule: public`. It is delivered to `#/servers/subscriberEndpoint` and carries the `NotePublishedEvent` message.
- **Operation `webhookNotePublished`**: `action: send` on that channel. The description says it maps one-to-one to the `note.published` domain event and fires each time a note moves to `published`, including after being archived and restored.
- **Message `NotePublishedEvent`** (title "Note published"): headers are `WebhookHeaders`, payload is `NotePublishedEnvelope`.
- **Schema `NotePublishedEnvelope`**: the Standard Webhooks envelope `{ type, timestamp, data }`. All three fields are required. `type` is an enum with the single value `note.published`, `timestamp` is a `date-time` string, and `data` is `NotePublishedPayload`. Extra properties are not allowed.
- **Schema `NotePublishedPayload`**: requires `noteId` (a `#/components/schemas/Id` ref) and `title` (string, the fallback-language title). Extra properties are not allowed.

## Relationships
- **`src/modules/webhooks/asyncapi.yaml`**: the host document. This file refs `#/servers/subscriberEndpoint` and `#/components/schemas/WebhookHeaders`, which that file declares. It is not valid on its own.
- **`src/modules/notes/asyncapi.domain-events.yaml`**: the operation description says the webhook is one-to-one with the `note.published` domain event, which belongs to the notes module's domain events.

## Notes
- This is a fragment, not a standalone document. It has no `asyncapi` version or `info` block, and it also uses `#/components/schemas/Id`, which this file does not define.
- Per the header comment, a bundler merges it into the `webhooks` section only while the module exists, and `GET /webhooks/events` lists the event only while the module is registered. Deleting the module removes its events from the contract.
- The module's `publicEvents` is what actually fires the event.
