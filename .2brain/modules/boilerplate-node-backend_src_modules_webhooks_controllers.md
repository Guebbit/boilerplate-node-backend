---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/webhooks/controllers/
files: 14
updated: 2026-12-29T06:52:45.637950+00:00
---

# src/modules/webhooks/controllers/

## Purpose

This module holds the Express HTTP controllers for the webhooks feature. They cover subscriptions, subscription secrets, the event catalogue and the delivery log. Each controller serves one route. Most are thin adapters: they validate input, build the caller (tenant) context, and delegate to the webhooks service.

## Key parts

- **Subscription CRUD**
  - `post-subscription.ts` handles `POST /webhooks/subscriptions`. It validates the body, creates the subscription and returns `201` with the first secret.
  - `get-subscription.ts` and `get-subscriptions.ts` read subscriptions. A missing subscription and one owned by another tenant both return 404. The list never returns a secret.
  - `update-subscription.ts` defines both `PUT` (replace) and `PATCH` (merge) through the shared `createUpdateController` factory.
  - `delete-subscription.ts` is a hand-written permanent delete. `createDeleteController` targets a soft/hard delete triplet, and this module has only a permanent delete.
- **Enable and disable**
  - `post-subscription-enable.ts` and `post-subscription-disable.ts` toggle a subscription. Each returns the updated subscription and responds 409 if it is already in the target state.
- **Secret management (rotation)**
  - `post-subscription-secret.ts` mints a new secret. The old one stays active.
  - `get-subscription-secret.ts` returns one living secret in plaintext.
  - `delete-subscription-secret.ts` removes a secret from the ring once consumers have switched over.
- **Deliveries**
  - `get-deliveries.ts` returns the tenant's delivery log, newest first. It can be filtered by subscription and/or status.
  - `get-delivery.ts` returns one delivery.
  - `post-delivery-replay.ts` is a support action. It re-sends a delivery synchronously, using the subscription's current URL and secret ring rather than the original attempt's values.
- **Catalogue**
  - `get-events.ts` lists the events a subscription can filter on. It marks which ones the calling user may subscribe to.

## How it connects

- **`src/modules/webhooks/`**: this is the parent feature module. The controllers call its service for the actual logic.
- **`src/infrastructure/http/`**: this supplies the shared controller factories used here, such as `createUpdateController` and the list-controller factory behind `get-subscriptions.ts`. The wider `src/infrastructure/` is also a listed dependency.
- Delete is the one place that departs from the shared factories. It is written by hand because of the permanent-delete-only model.
- `post-delivery-replay.ts` points to `docs/modules/webhooks.md#managing-it` for its documentation.

## Where to start

- `post-subscription.ts`: a typical hand-written controller that validates, builds the caller context, calls the service and returns the result.
- `get-subscriptions.ts` together with `update-subscription.ts`: they show how the shared factories reduce a controller to a declarative wrapper.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_webhooks_controllers["src/modules/webhooks/controllers/"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_modules_webhooks["src/modules/webhooks/<br/>40 files"]
    m_src_modules_webhooks_controllers --- m_src_infrastructure
    m_src_modules_webhooks_controllers --- m_src_infrastructure_http
    m_src_modules_webhooks_controllers --- m_src_modules_webhooks
    style m_src_modules_webhooks_controllers stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_modules_webhooks|src/modules/webhooks/]]

## Files
- `src/modules/webhooks/controllers/delete-subscription-secret.ts` — Express controller for `DELETE /webhooks/subscriptions/:id/secrets/:secretId`. It removes one entry from a webhook subscription's secret ring. This is the second half of a secret rotation, done once every consumer has switched to the new secret.
- `src/modules/webhooks/controllers/delete-subscription.ts` — Express controller for `DELETE /webhooks/subscriptions/:id`. It permanently removes a webhook subscription. It is written by hand instead of using `createDeleteController`, because that factory targets the soft/hard delete triplet and this module only has a permanent delete.
- `src/modules/webhooks/controllers/get-deliveries.ts` — Controller for `GET /webhooks/deliveries`. It returns the calling tenant's webhook delivery log, newest first. The log can optionally be filtered by subscription and/or status.
- `src/modules/webhooks/controllers/get-delivery.ts` — Express controller for `GET /webhooks/deliveries/:id`. It returns a single webhook delivery from the calling tenant's delivery log.
- `src/modules/webhooks/controllers/get-events.ts` — Express controller for `GET /webhooks/events`, the public webhook event catalogue. It returns every event a subscription may filter on, and marks whether the calling tenant user may subscribe to each one.
- `src/modules/webhooks/controllers/get-subscription-secret.ts` — Express controller for `GET /webhooks/subscriptions/:id/secrets/:secretId`. It returns one living signing secret of a webhook subscription in plaintext. It is a thin HTTP adapter: it validates the subscription id, builds the caller context, and delegates to the service.
- `src/modules/webhooks/controllers/get-subscription.ts` — Controller for `GET /webhooks/subscriptions/:id`. It returns one webhook subscription belonging to the calling tenant, including the caller's `actions`. A missing subscription and a subscription owned by another tenant both produce a 404.
- `src/modules/webhooks/controllers/get-subscriptions.ts` — Controller for `GET /webhooks/subscriptions`. It returns the calling tenant's webhook subscriptions, newest first unless `sort` says otherwise. It never returns a secret. It's a thin declarative wrapper around the shared list-controller factory.
- `src/modules/webhooks/controllers/post-delivery-replay.ts` — Express controller for `POST /webhooks/deliveries/:id/replay`, a support action. It re-sends a webhook delivery synchronously, using the subscription's current URL and secret ring (not the values from the original attempt). Documented in `docs/modules/webhooks.md#managing-it`.
- `src/modules/webhooks/controllers/post-subscription-disable.ts` — Express controller for `POST /webhooks/subscriptions/:id/disable`. It pauses a webhook subscription by hand and returns the updated subscription. Its doc comment says it responds 409 when the subscription is already paused.
- `src/modules/webhooks/controllers/post-subscription-enable.ts` — Express controller for `POST /webhooks/subscriptions/:id/enable`. It turns a webhook subscription back on, from either kind of "off" state, and returns the updated subscription. The route answers 409 when the subscription is already enabled.
- `src/modules/webhooks/controllers/post-subscription-secret.ts` — Express controller for `POST /webhooks/subscriptions/:id/secrets`. It mints a new secret for an existing webhook subscription and returns the subscription view together with the new secret's plaintext. The old secret stays active until it is removed through `DELETE .../secrets/:secretId`.
- `src/modules/webhooks/controllers/post-subscription.ts` — Express controller for `POST /webhooks/subscriptions`. It validates the request body, creates a webhook subscription through the webhooks service, and returns a `201 Created` response. The response includes the subscription's first secret.
- `src/modules/webhooks/controllers/update-subscription.ts` — Defines the HTTP controllers for updating a webhook subscription: `PUT /webhooks/subscriptions/:id` (replace) and `PATCH /webhooks/subscriptions/:id` (merge). Both are produced by the shared `createUpdateController` factory. The file exists so that both verbs share one tenant-scoped call into the webhooks service.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
