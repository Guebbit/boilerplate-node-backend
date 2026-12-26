---
source: src/modules/webhooks/routes.ts
source_sha256: ef312045b9ec97c9d09a7a883ecd2eccfc87c78aff04214ca26d06a2794de7a2
context_sha256: 551607e027bb28cbcea4f04ef1278e7b35168665ddad4099a66403c581127832
generated_at: 2026-12-25T00:39:50.912791+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/routes.ts

## Purpose
Defines the Express router for the `/webhooks` admin surface: webhook subscriptions, the delivery log, delivery replay, and the event catalogue. Every route is guarded by a `<action>:WebhookSubscription` permission rule. There are no public routes.

## Key elements
- `router` (exported): the Express `Router`. It first applies `getAuth` and `isAuthOrCredential` to all routes.
- Subscription routes (`/subscriptions`):
  - `GET /` lists subscriptions (`read`).
  - `POST /` creates one (`create`).
  - `GET /:id` fetches one (`read`).
  - `PUT /:id` replaces a subscription (`update`).
  - `PATCH /:id` partially updates it (`update`).
  - `DELETE /:id` removes it (`delete`).
- State routes (`update`):
  - `POST /:id/enable` re-enables a subscription, whatever disabled it.
  - `POST /:id/disable` pauses it by hand.
- Secret routes (`update`):
  - `POST /:id/secrets` adds a new ring secret, and the old one stays active.
  - `DELETE /:id/secrets/:secretId` drops one ring secret, which ends a rotation.
- Delivery routes (`/deliveries`):
  - `GET /` returns the delivery log, newest first (`read`).
  - `GET /:id` returns one delivery (`read`).
  - `POST /:id/replay` re-sends a delivery now (`update`).
- `GET /events` returns the event catalogue a subscription can filter on (`read`).

## Relationships
- `@kernel/middlewares/authorizations` supplies `getAuth`, `isAuthOrCredential` and `requirePermission`. They handle authentication and permission checks for every route.
- Each route delegates to a handler in `controllers/`:
  - `get-subscriptions`: `listWebhookSubscriptions`
  - `post-subscription`: `createWebhookSubscription`
  - `get-subscription`: `getWebhookSubscription`
  - `update-subscription`: `replaceWebhookSubscription` and `updateWebhookSubscription`
  - `delete-subscription`: `deleteWebhookSubscription`
  - `post-subscription-enable`: `enableWebhookSubscription`
  - `post-subscription-disable`: `disableWebhookSubscription`
  - `post-subscription-secret`: `createWebhookSubscriptionSecret`
  - `delete-subscription-secret`: `deleteWebhookSubscriptionSecret`
  - `get-deliveries`: `listWebhookDeliveries`
  - `get-delivery`: `getWebhookDelivery`
  - `post-delivery-replay`: `replayWebhookDelivery`
  - `get-events`: `listWebhookEvents`
- `module.ts` is a graph neighbor of this file. The router is exported for it. The file itself doesn't show how it is mounted.

## Notes
- `isAuthOrCredential` is used instead of `isAuth`, so `sk_...` API keys and `pat_...` personal tokens can call these routes as well as user sessions.
- Permissions are all checked against the `WebhookSubscription` subject, including for deliveries and events. Reading deliveries and events needs `read`, and replaying a delivery needs `update`.
- Secret management and enable/disable need `update`, not `create` or `delete`.
