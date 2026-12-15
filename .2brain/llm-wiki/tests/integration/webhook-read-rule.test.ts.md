---
source: tests/integration/webhook-read-rule.test.ts
source_sha256: 54e2693fd193e514c34c542a0b58c4f8334074689d98a2e7a1685cf4dbf5669f
context_sha256: 273a0c448063ac4d5c7259c66c67a9c10360f40299939d7c66083bc3d1e43089
generated_at: 2026-12-14T13:18:36.803363+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/webhook-read-rule.test.ts

## Purpose
An HTTP-level integration test, run through the real app, for the per-event read rule on webhook subscriptions. It checks that an API key holding only the webhook permissions cannot subscribe to an event whose read rule it lacks. It also checks that the events catalogue reports this in advance through `actions.subscribe`.

## Key elements
- `setupTestDb()`: called at module level to set up the test database.
- `inAWeek()`: returns an ISO timestamp one week from now, used as the key's `expiresAt`.
- `webhookOnlyKey()`: creates a user (`minter@example.com`) and authenticates as `admin`. It then POSTs `/api-keys` with permissions `create:WebhookSubscription` and `read:WebhookSubscription`. It returns `Bearer <secret>`, parsed with the `CreateApiKey201Response` schema.
- Test "is refused a user.updated subscription, naming the event": POSTs `/webhooks/subscriptions` with `eventTypes: ['user.updated']`. It expects a 403 with error code `WEBHOOK_EVENT_READ_REQUIRED` and a message containing `user.updated`.
- Test "sees in the catalogue which events it may not subscribe to": GETs `/webhooks/events` and parses the body with `ListWebhookEvents200Response`. It expects `actions.subscribe` to be `false` for `user.updated` and `true` for `note.published`.

## Relationships
- `tests/support/contract.ts` is imported for its side effects (`@tests/contract`). The file doesn't show what it does.
- `tests/support/setup-test-db.ts` supplies `setupTestDb`.
- `tests/support/http.ts` supplies `api()`, which makes the requests, and `authenticateAs('admin')`, which returns the admin bearer used to mint the key.
- `tests/support/body-of.ts` supplies `bodyOf`, which parses responses against the zod response schemas.
- `src/modules/users/tests/factories.ts` supplies `createUser`.
- `tests/support/api.ts` is a graph neighbor, but this file doesn't import it directly.

## Notes
- `note.published` is a public event with no read rule. The second test uses it to show the rule applies per event and is not a blanket restriction.
- The key is deliberately given no permission that reads accounts, so `user.updated` is denied.
