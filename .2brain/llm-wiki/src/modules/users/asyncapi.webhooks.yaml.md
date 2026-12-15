---
source: src/modules/users/asyncapi.webhooks.yaml
source_sha256: 3eac6909d6184794fda1dd2dc7dfbceef5140693ee966cd987134128e89d3e50
context_sha256: 810dadbf670d7440a6bc0f46157ee328893deb32dd5e840bfd7b724da0035cb8
generated_at: 2026-12-14T12:15:20.075533+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/asyncapi.webhooks.yaml

## Purpose
AsyncAPI fragment describing the users module's outbound webhook events (`user.erased` and `user.updated`). It is not a standalone document: it refs `#/servers/subscriberEndpoint` and `#/components/schemas/WebhookHeaders`, which `src/modules/webhooks/asyncapi.yaml` declares. The bundler (`scripts/contracts/asyncapi-section-fragments.ts`) merges it into the `webhooks` section only while that module exists. Events use the Standard Webhooks envelope `{ type, timestamp, data }` and carry ids only, per the header comment's GDPR Art. 19 rationale. The module's `publicEvents` in `module.ts` is what fires them.

## Key elements
- **Channels**
  - `user.erased` and `user.updated`.
  - Both use `x-read-rule: read:User`, are served by `subscriberEndpoint`, and each carries one message.
- **Operations** (both `action: send`)
  - `webhookUserErased`: fires once per erasure, in the erasure's own transaction. Erasures are an admin hard delete, the purge after the self-deletion grace, and the inactivity erase. It never fires at the lock, at the start of the grace, or on a soft delete.
  - `webhookUserUpdated`: fires once per committed change to username, email, phone, website or picture. Triggers are an admin edit, the owner's profile edit, an email-change confirmation and its undo. It does not fire for unchanged resends, unconfirmed email-change requests, or preference changes (locale, consent).
- **Messages**: `UserErasedEvent` and `UserUpdatedEvent`. Each uses `WebhookHeaders` for headers and its envelope schema for the payload.
- **Schemas**
  - `UserIdPayload`: `{ userId }`.
  - `UserErasedEnvelope`: `type` is `user.erased`, `timestamp` is a date-time, and `data` is `UserIdPayload`.
  - `UserUpdatedPayload`: `userId` plus `changed`. `changed` is a non-empty array of `username | email | phone | website | imageUrl`.
  - `UserUpdatedEnvelope`: `type` is `user.updated`, `timestamp` is a date-time, and `data` is `UserUpdatedPayload`.
  - All schemas set `additionalProperties: false`.

## Relationships
- **`src/modules/webhooks/asyncapi.yaml`**: the host document. It declares the `subscriberEndpoint` server and the `WebhookHeaders` schema that this fragment refs. Both are resolved only after bundling. The `Id` schema is also referenced via `#/components/schemas/Id` and is not defined here.
- **`src/modules/users/asyncapi.domain-events.yaml`**: the sibling users-module AsyncAPI file. This file contains no references to it. The two are linked through the dependency graph only.

## Notes
- `changed` lists field names only and never values. Recipients refetch the account through the API.
- `user.erased` carries only the id, so the delivery log never holds a fresh copy of an erased person's address. Recipients should drop whatever they hold under that `userId`.
- Unresolved `$ref`s are expected when the file is read on its own.
