---
source: src/modules/webhooks/routes.ts
source_sha256: 806c5f44fb2ae06559708a23a3f18b563c19ada06e24b31e4decf2b4d04cb153
context_sha256: 67c748952f4aca58b1b447e2813f87c56eeab205231e280edda6a740b00a8f67
generated_at: 2026-12-29T06:40:10.413699+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/routes.ts

## Purpose
Defines the Express router mounted at `/webhooks`. It exposes the admin surface for webhook subscriptions, the delivery log, delivery replay, and the event catalogue. Every route is permission-gated; there are no public routes.

## Key elements
- `router` (exported): the Express `Router` holding all routes.
- Router-wide middleware: `getAuth` followed by `isAuthOrCredential`. This lets an `sk_...` API key or a `pat_...` personal token reach the module, as well as a normal authenticated user.
- Subscription routes under `/subscriptions`:
  - `GET /` lists subscriptions (`listWebhookSubscriptions`).
  - `POST /` creates one (`createWebhookSubscription`).
  - `GET /:id` fetches one (`getWebhookSubscription`).
  - `PUT /:id` replaces one (`replaceWebhookSubscription`).
  - `PATCH /:id` updates one (`updateWebhookSubscription`).
  - `DELETE /:id` removes one (`deleteWebhookSubscription`).
  - `POST /:id/enable` and `POST /:id/disable` call `enableWebhookSubscription` and `disableWebhookSubscription`.
  - `POST /:id/secrets` adds a ring secret (`createWebhookSubscriptionSecret`).
  - `DELETE /:id/secrets/:secretId` drops one ring secret (`deleteWebhookSubscriptionSecret`).
- Delivery routes:
  - `GET /deliveries` lists the log, newest first (`listWebhookDeliveries`).
  - `GET /deliveries/:id` fetches one delivery (`getWebhookDelivery`).
  - `POST /deliveries/:id/replay` re-sends a delivery now (`replayWebhookDelivery`).
- `GET /events` returns the event catalogue a subscription may filter on (`listWebhookEvents`).

## Relationships
- `@kernel/middlewares/authorizations` provides `getAuth`, `isAuthOrCredential` and `requirePermission`. Auth is applied router-wide, and each route adds its own `requirePermission(action, 'WebhookSubscription')`.
- `@infrastructure/http/middlewares/idempotency` provides `idempotencyKeyWithout`. It is used only on `POST /subscriptions`.
- `./controllers/*` hold the handlers. Each route maps to one controller file: `get-subscriptions`, `post-subscription`, `update-subscription` (which exports both the replace and update handlers), `get-subscription`, `delete-subscription`, `post-subscription-enable`, `post-subscription-disable`, `post-subscription-secret`, `delete-subscription-secret`, `get-deliveries`, `get-delivery`, `post-delivery-replay` and `get-events`.

## Notes
- All permission checks use the `WebhookSubscription` subject, including the delivery and event routes. The action mapping is:
  - `read`: list or get subscriptions, list or get deliveries, list events.
  - `create`: create a subscription.
  - `update`: replace or patch a subscription, enable, disable, add or remove a secret, and replay a delivery.
  - `delete`: delete a subscription only.
- Removing a ring secret requires `update`, not `delete`.
- `POST /subscriptions` uses `idempotencyKeyWithout(['secret'])`. Per the route comment, the idempotency ledger keeps the webhook but never its secret.
- No other mutating route uses idempotency middleware.
- Enable switches a subscription back on "whatever switched it off", and disable is a manual pause.
- Adding a secret leaves the old one active, which supports rotation. Deleting the old secret ends the rotation.
