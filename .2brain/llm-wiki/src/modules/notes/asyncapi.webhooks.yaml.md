---
source: src/modules/notes/asyncapi.webhooks.yaml
source_sha256: e8b7a2dd22faafdfbe2cfdb4d106369ca80b3bd2a050636aa695739742c4d47d
context_sha256: 660e0069d130d3502eeefe4577c41adf895ffefc5f244703020c922de24a68e2
generated_at: 2026-12-24T23:33:42.807876+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/asyncapi.webhooks.yaml

## Purpose
AsyncAPI fragment declaring the `notes` module's single outbound webhook event, `note.published`. It is not a standalone document: it refs `#/servers/subscriberEndpoint` and `#/components/schemas/WebhookHeaders`, which the main webhooks AsyncAPI document declares. The bundler merges it into the `webhooks` section only while the module exists, and `GET /webhooks/events` lists the event only while the module is registered. Deleting the module removes its events from the contract.

## Key elements
- **Channel `note.published`**: address `note.published`, `x-read-rule: public`, delivered to the `subscriberEndpoint` server, carrying `NotePublishedEvent`.
- **Operation `webhookNotePublished`**: `action: send` on that channel. It maps one-to-one to the `note.published` domain event and fires each time a note moves to `published`, including after being archived and restored.
- **Message `NotePublishedEvent`**: headers are `WebhookHeaders`. The payload is `NotePublishedEnvelope`.
- **Schema `NotePublishedEnvelope`**: the Standard Webhooks envelope `{ type, timestamp, data }`.
  - `type` is an enum with the single value `note.published`.
  - `timestamp` is a `date-time` string.
  - `data` is `NotePublishedPayload`.
- **Schema `NotePublishedPayload`**: requires `noteId` (a `$ref` to the shared `Id` schema) and `title` (the fallback-language title).

Both schemas set `additionalProperties: false`.

## Relationships
- `asyncapi.domain-events.yaml` is the sibling fragment for the module's domain events. The operation description here says this webhook is one-to-one with the `note.published` domain event.

## Notes
- Because the file is a fragment, its `$ref`s (including `Id`) do not resolve on its own. They resolve only after bundling.
- The file's header comment says the module's `publicEvents` is what actually fires the webhook. This file only describes it.
