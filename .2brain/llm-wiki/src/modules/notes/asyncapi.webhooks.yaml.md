---
source: src/modules/notes/asyncapi.webhooks.yaml
generated_at: 2026-12-14T08:11:46.874398+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/asyncapi.webhooks.yaml

## Purpose
AsyncAPI fragment declaring the notes module's single webhook event, `note.published`. It is not a standalone document: it references `#/servers/subscriberEndpoint` and `#/components/schemas/WebhookHeaders`, which are declared elsewhere in the contract and not in this file. Because it lives inside the module, the event leaves the contract if the module is deleted.

## Key elements
- **Channel `note.published`**: address `note.published`, marked `x-read-rule: public`, delivered to the `subscriberEndpoint` server, with one message, `NotePublishedEvent`.
- **Operation `webhookNotePublished`**: `action: send` on that channel. It is one-to-one with the `note.published` domain event and fires each time a note moves to `published`, including after being archived and restored.
- **Message `NotePublishedEvent`** (titled "Note published"): headers are `WebhookHeaders`; payload is `NotePublishedEnvelope`.
- **Schema `NotePublishedEnvelope`**: the Standard Webhooks envelope `{ type, timestamp, data }`, all required. `type` is an enum with the single value `note.published` (titled `NotePublishedEventType`), `timestamp` is a `date-time` string, and `data` is `NotePublishedPayload`. No additional properties are allowed.
- **Schema `NotePublishedPayload`**: requires `noteId` (a ref to the shared `Id` schema) and `title` (string, the fallback-language title). No additional properties are allowed.

## Relationships
- Companion to `asyncapi.domain-events.yaml` in the same module. The operation description says this webhook is one-to-one with the domain event of the same name, `note.published`.

## Notes
- Because this is a fragment, its `$ref`s (`subscriberEndpoint`, `WebhookHeaders`, `Id`) resolve only after bundling. They won't resolve if the file is validated alone.
- Per the header comments, a bundler merges it into the `webhooks` section only while the module exists, and the module's `publicEvents` is what actually fires the event. Editing this file changes the published contract, not whether the event fires.
