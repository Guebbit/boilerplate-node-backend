---
source: src/modules/users/asyncapi.webhooks.yaml
source_sha256: 489843df479ccecfba436e33f42895b0bd18719360fc5e0c2b9fb199506fd068
context_sha256: 10951dca8d967bee388db2b9735873b20366de7bcb5036591daae2cd916cb9d5
generated_at: 2026-12-29T06:34:15.821473+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/asyncapi.webhooks.yaml

## Purpose
AsyncAPI fragment declaring the users module's webhook events, `user.erased` and `user.updated`. It is not a standalone document. It refs `#/servers/subscriberEndpoint` and `#/components/schemas/WebhookHeaders`, which `webhooks/asyncapi.yaml` declares. The bundler (`scripts/contracts/asyncapi-section-fragments.ts`) merges it into the `webhooks` section only while that module exists. Every event uses the Standard Webhooks envelope `{ type, timestamp, data }` and carries ids only, so recipients fetch person data through the API (GDPR Art. 19).

## Key elements
- **Channels** `user.erased` and `user.updated`: each has `x-read-rule: read:User`, targets the `subscriberEndpoint` server, and carries one message.
- **Operations** (both `action: send`):
  - `webhookUserErased` fires once per erasure, in the erasure's own transaction. Triggers are an admin hard delete, the purge after the self-deletion grace, the inactivity erase, and the erasure of a never-confirmed address. It does not fire at the lock, at the start of the grace, or for a soft delete.
  - `webhookUserUpdated` fires once per committed change to username, email, phone, website or picture. Triggers are an admin edit, the owner's profile edit, an email-change confirmation, and its undo. It does not fire when a request resends stored values, for an unconfirmed email-change request, or for preference changes (locale, consent).
- **Messages** `UserErasedEvent` and `UserUpdatedEvent`: use the shared `WebhookHeaders` schema for headers and the matching envelope for the payload.
- **Schemas**:
  - `UserIdPayload` is `{ userId }`, where `userId` refs the shared `Id` schema.
  - `UserErasedEnvelope` wraps `UserIdPayload`, with `type` fixed to `user.erased`.
  - `UserUpdatedPayload` is `{ userId, changed[] }`. `changed` has at least one item, each from `username | email | phone | website | imageUrl`. It names the fields that moved and never carries their values.
  - `UserUpdatedEnvelope` wraps `UserUpdatedPayload`, with `type` fixed to `user.updated`.
  - All objects set `additionalProperties: false`.

## Relationships
- `src/modules/webhooks/openapi.yaml` is a neighbor in the graph. Per the file header, the shared pieces this fragment depends on (`subscriberEndpoint`, `WebhookHeaders`, and `Id`, which the file uses without declaring) come from the webhooks module's AsyncAPI document, not from this file.
- The module's `publicEvents` in `module.ts` is what fires these events.

## Notes
- The erased payload contains only the id, so the delivery log never holds a fresh copy of an erased person's address. Recipients drop what they hold under that `userId`.
- The fragment resolves only after bundling. Its `$ref`s to `#/servers/...` and `#/components/schemas/WebhookHeaders` and `Id` do not resolve on their own.
