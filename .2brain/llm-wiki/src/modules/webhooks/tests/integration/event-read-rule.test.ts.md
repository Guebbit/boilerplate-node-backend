---
source: src/modules/webhooks/tests/integration/event-read-rule.test.ts
source_sha256: b1fb7b8c7119c685b8d20e9c8e4f001437f33a61c267c181abb239fbc23dba12
context_sha256: 0c45dbb07a4f27287e0035e747f09555160a676174a07a05d75b4d1670c9ff45
generated_at: 2026-12-14T12:43:01.688534+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/integration/event-read-rule.test.ts

## Purpose
Integration tests for the webhook "event read rule". A subscription hands an event stream to a machine, so a caller may only write or act on a subscription if they may read every event it carries. The file exercises each path that could take over a stream the caller can't read: create, update, secret rotation, replay, and the delivery job itself. Narrowing and redirecting a stream (which needs an event a manager may read) is covered in `public-event.test.ts`, not here.

## Key elements
- `setupTestDb()` plus `beforeAll`/`afterAll`: the DB is set up, and the webhook catalog is registered with `['users']` for the run, then reset to `[]`.
- `asManager` / `asAdmin`: caller contexts built with `callerAs(...)`, both with `analyticsConsent: false`. The manager writes subscriptions but can't read accounts; the admin can.
- `adminSubscription(eventTypes)`: creates an admin-owned subscription through `create` and returns the stored row. It throws if creation is refused.
- `codeOf(result)`: returns the first error code of a refusal, or `undefined` on success.
- `deliveryOf(subscription, eventType, subjectId?)`: inserts a pending delivery directly via `webhookDeliveryRepository.create`.
- Test groups:
  - `create`: a manager subscribing to `user.updated` or `*` gets 403 with `WEBHOOK_EVENT_READ_REQUIRED`. An admin can subscribe to `*` and gets 201.
  - `update`: a manager changing the `url` of an admin's stream is refused, and the stored url is unchanged. A description-only update succeeds.
  - `createSecret`: a manager rotating the secret is refused, and the row still has 1 secret. `list` shows `actions.createSecret` as `false` to the manager and `true` to the admin.
  - `a delivery`:
    - `replay` is refused for a caller who can't read the event, and the delivery stays `pending`.
    - `subjectId` is shown to an admin in both `listDeliveries` and `get`, and withheld from a manager in both. The manager still sees the item.
    - `processDeliveryJob` marks a delivery `exhausted`, with the error `Event no longer matches the subscription filter`, when the subscription no longer names its event type.

## Relationships
- `services/subscriptions`: provides `create`, `update`, `createSecret` and `list`.
- `services/deliveries`: provides `get`, `list` (imported as `listDeliveries`) and `replay`.
- `services/attempt`: provides `processDeliveryJob`, which is run directly on a delivery.
- `services/catalog`: `registerWebhookCatalog` sets which event groups are known, so `user.*` events resolve.
- `repository`: `webhookSubscriptionRepository` and `webhookDeliveryRepository` are used to seed deliveries and to check that rows were left unchanged.
- `tests/support/callers` (`callerAs`) and `tests/support/setup-test-db` (`setupTestDb`): test helpers for role-based callers and DB lifecycle.

## Notes
- Refusals are checked by error code (`WEBHOOK_EVENT_READ_REQUIRED`), and the refused tests also read the row back to confirm nothing was written.
- Deliveries are inserted straight into the repository, so the replay, read and job tests don't need a real event dispatch.
- Reading a delivery without the event read permission is not an error. The `subjectId` field is left out of the response.
