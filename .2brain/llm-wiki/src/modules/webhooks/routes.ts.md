---
source: src/modules/webhooks/routes.ts
source_sha256: 23680524efa01d974a3ac0023046fa444021d3b13b79644ebf15056b3ced32a8
context_sha256: 551607e027bb28cbcea4f04ef1278e7b35168665ddad4099a66403c581127832
generated_at: 2026-12-14T12:38:40.284164+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/routes.ts

## Purpose
Defines the `/webhooks` Express router. It covers webhook subscriptions, the delivery log, delivery replay, and the event catalogue. Every route requires authentication and a `<action>:WebhookSubscription` permission. This module has no public routes.

## Key elements
- `router`: the exported Express `Router`. Its only export.
- `router.use(getAuth, isAuthOrCredential)`: applies to every route. It accepts a normal authenticated user or an `sk_...` API key, so machine consumers can manage subscriptions.
- Subscription routes (under `/subscriptions`):
  - `GET /` lists subscriptions (`read`).
  - `POST /` creates one (`create`).
  - `GET /:id` fetches one (`read`).
  - `PUT /:id` replaces a subscription (`update`).
  - `PATCH /:id` updates only the fields sent (`update`).
  - `DELETE /:id` removes one (`delete`).
  - `POST /:id/enable` and `POST /:id/disable` switch it on or off (`update`).
  - `POST /:id/secrets` adds a ring secret (`update`).
  - `DELETE /:id/secrets/:secretId` removes a ring secret (`update`).
- Delivery routes:
  - `GET /deliveries` lists the delivery log, newest first (`read`).
  - `GET /deliveries/:id` fetches one delivery (`read`).
  - `POST /deliveries/:id/replay` re-sends a delivery (`update`).
- `GET /events`: the event catalogue a subscription can filter on (`read`).

## Relationships
- Imports `getAuth`, `isAuthOrCredential` and `requirePermission` from `src/kernel/middlewares/authorizations.ts`.
- Each route is wired to one handler in `src/modules/webhooks/controllers/`:
  - `get-subscriptions.ts`
  - `post-subscription.ts`
  - `get-subscription.ts`
  - `update-subscription.ts`, which supplies both `replaceWebhookSubscription` and `updateWebhookSubscription`
  - `delete-subscription.ts`
  - `post-subscription-enable.ts`
  - `post-subscription-disable.ts`
  - `post-subscription-secret.ts`
  - `delete-subscription-secret.ts`
  - `get-deliveries.ts`
  - `get-delivery.ts`
  - `post-delivery-replay.ts`
  - `get-events.ts`
- `src/modules/webhooks/module.ts` is a graph neighbor, but this file's content doesn't show how it uses the router.

## Notes
- Every route, including the delivery log, replay and event catalogue, is checked against the `WebhookSubscription` subject. Only the action varies.
- Replaying a delivery and managing secrets, including enabling and disabling, all need `update`. Only `DELETE /subscriptions/:id` needs `delete`.
- Adding a secret leaves the old one active, and deleting a secret ends the rotation.
- `enable` switches a subscription back on whatever switched it off.
