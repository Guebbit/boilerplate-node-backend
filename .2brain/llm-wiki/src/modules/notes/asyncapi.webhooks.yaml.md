---
source: src/modules/notes/asyncapi.webhooks.yaml
generated_at: 2026-12-14T11:57:32.047969+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/asyncapi.webhooks.yaml

## Purpose
An AsyncAPI **fragment** (not a standalone document) that declares the notes module's webhook events. Its only event is `note.published`. The fragment is merged into the `webhooks` section of the contract only while the notes module exists, so deleting the module removes its events from the contract.

## Key elements
- **Channel `note.published`**: marked `x-read-rule: public`. It is delivered to the shared `#/servers/subscriberEndpoint` server and carries the `NotePublishedEvent` message.
- **Operation `webhookNotePublished`**: `action: send` on the `note.published` channel. It is described as one-to-one with the `note.published` domain event. It fires each time a note moves to `published`, including after it is archived and brought back.
- **Message `NotePublishedEvent`**: headers use `WebhookHeaders`, and the payload is `NotePublishedEnvelope`.
- **Schema `NotePublishedEnvelope`**: the Standard Webhooks envelope `{ type, timestamp, data }`. `type` is an enum with the single value `note.published`, `timestamp` is a `date-time` string, and `data` is `NotePublishedPayload`. Extra properties are not allowed.
- **Schema `NotePublishedPayload`**: requires `noteId` (a `$ref` to `#/components/schemas/Id`) and `title` (a string holding the fallback-language title). Extra properties are not allowed.

## Relationships
- **`src/modules/webhooks/asyncapi.yaml`**: this is the host document. The fragment refs `#/servers/subscriberEndpoint` and `#/components/schemas/WebhookHeaders`, which that file declares. `Id` is also referenced here but not defined here, so it must resolve in the merged document.
- **`src/modules/notes/asyncapi.domain-events.yaml`**: the operation's description says it maps one-to-one to the `note.published` domain event. That event is presumably declared in this neighbor.

## Notes
- The file is not valid on its own, because the `$ref`s only resolve after merging.
- A bundler merges this fragment into the `webhooks` section, and `GET /webhooks/events` lists the event only while the notes module is registered.
- Every webhook body uses the `{ type, timestamp, data }` envelope. Adding a new event means adding its own envelope and payload schemas in the same way.
