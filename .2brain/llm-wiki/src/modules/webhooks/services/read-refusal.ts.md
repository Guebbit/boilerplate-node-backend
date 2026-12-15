---
source: src/modules/webhooks/services/read-refusal.ts
source_sha256: a8d66583dfb0d2439c1c350ce0d08fe2c30b4f344b120b9338d99277228b9a4e
context_sha256: f972969f454c5083469aec062a6f4927ee38f56fa26d705c4a11b52d8a467d6e
generated_at: 2026-12-14T12:41:14.097985+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/services/read-refusal.ts

## Purpose
Defines the single refusal returned when a caller tries to give a webhook receiver events they aren't allowed to read. It is shared by every write that hands an event stream to a receiver (create, update, secret rotation) and by replay, so they all produce the same error.

## Key elements
- `rejectEventReadRequired(names)`: takes a readonly list of unreadable event names, as produced by `unreadableEventTypes`. It returns a `ResponseReject` built with `generateReject(403, ...)`. The error code is `ERROR_CODES.WEBHOOK_EVENT_READ_REQUIRED`. The message is the i18n string `webhooks.event-read-required`, with `names` joined by `", "` and passed as the `names` parameter.

## Relationships
- `src/infrastructure/http/response.ts`: provides `generateReject` and the `ResponseReject` type. This file uses them to build the 403 response.
- `src/infrastructure/i18n/index.ts`: provides `t`, which localizes the message. `src/infrastructure/i18n/context.ts` is a graph neighbor, but this file doesn't reference it directly.
- `deliveries.ts` and `subscriptions.ts` (same folder): these are the neighbors expected to call this helper. The module doc names replay and the create, update and secret-rotation writes as the shared callers. Their code isn't shown here.

## Notes
- The function only builds the rejection. It doesn't check permissions or compute which events are unreadable. The caller must supply `names`.
- It returns the rejection and doesn't throw. Callers decide how to use it.
- The error code comes from `ERROR_CODES` in `@api/error-codes`.
