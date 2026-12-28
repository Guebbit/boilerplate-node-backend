---
type: concept
audience: [developer]
---

# Endpoints

Why the application's HTTP surface is shaped the way it is, domain by domain — the reasoning that
does not fit in a table row.

```mermaid
flowchart LR
    Q["a question about a route"] --> L{"which one?"}
    L -->|"what does it accept and answer"| O["openapi.yaml"]
    L -->|"which middleware guards it"| R["src/modules/NAME/routes.ts"]
    L -->|"why is it shaped so"| P["this page, one section per domain"]
```

::: tip Looking for the exhaustive list?
The complete, authoritative list of routes is [`openapi.yaml`](../build/openapi-workflow.md) — every path,
its parameters, its bodies and its declared responses, and the document every client and every
generated type is built from. Open it in any viewer, or run `npm run contracts:bundle -- bruno`
for a collection you can send requests from.

What each route's middleware chain actually enforces is `src/modules/<name>/routes.ts`, one line
per endpoint. This page is the _why_ around both.
:::

## System (public)

A minimal root endpoint used to verify the process is alive, and `GET /config`: the one public answer a client boots from ([what it carries](./config.md)).

An unknown path answers 404. A path the contract knows, asked with a method it does not give it, answers 405 with an `Allow` header ([why and how](../understand/write-methods.md#a-known-path-with-the-wrong-method)).

## Observability

> The domain behind these routes: [`observability`](../modules/observability.md) · routes and middleware: `src/modules/observability/routes.ts`

Endpoints for health checks, metrics, and audit logs. None of these is public. The live dashboard's SSE stream needs `read:ObservabilitySnapshot` (by session cookie, since an `EventSource` cannot set a header), Prometheus scrapes `/observability/metrics` with a static token, and the rest need `read:ObservabilitySnapshot` and are intended for internal tooling. See the dedicated [Observability Endpoints](./observability.md) page for response shapes and tool links.

## Account & Auth

> The domain behind these routes: [`account`](../modules/account.md) · routes and middleware: `src/modules/account/routes.ts`

Two ways to stay signed in, picked per deployment (`session` on `GET /config` says which; [the two modes](../understand/sessions.md)). In `jwt` mode login returns a short-lived access `token` and sets a long-lived refresh cookie, and `POST /account/refresh` issues a new access token without re-authenticating. In `cookie` mode login sets one HttpOnly `__Host-session` cookie (or, for a client that asks for `transport: bearer`, returns a `sessionToken` to send as `Authorization: Bearer ses_…`), and there is nothing to refresh. Password reset is a two-step flow: request sends an email with a signed link, confirm validates it and updates the password. Email verification follows the same two-step shape — signup sends the first link automatically, and `verified` on the `User` is informational only (no endpoint refuses an unverified account). An account that never verifies is, by default, [locked and later erased](../understand/data-retention-accounts.md#never-confirmed-locked-then-erased).

Expired sessions and one-time tokens need no sweep: each row carries its own expiry date and the
database deletes it. The one nightly job here, `reap:previous-emails`
(`services/previous-email-cleanup.ts`), forgets the previous address of an account whose
[undo window](../modules/account-proof-and-export.md#undo-window) has ended. There is no endpoint for it: a manual run is `npm run job reap:previous-emails` (inside a running container:
`cd /app && node --import tsx scripts/ops/run-job.ts reap:previous-emails`).

## Users (staff)

> The domain behind these routes: [`users`](../modules/users.md) · routes and middleware: `src/modules/users/routes.ts`

Full user management, behind `read:User` / `create:User` / `update:User` / `delete:User` per route; the action doors have their own keys: `ban:User` (activate, deactivate) and `assign:Role` (assign and revoke a role). The equivalent self-service actions (profile read, account deletion) live under `/account`.

The three `/hard` routes are not extra operations in disguise. Each mounts the same handler as its
`:id` sibling behind `routeFlag('hardDelete')`, so the destructive variant has a URL of its own —
which is what makes it something a client asks for deliberately rather than a query string it can
set by accident.

## Locales

> The domain behind these routes: [`locales`](../modules/locales.md) · routes and middleware: `src/modules/locales/routes.ts`

Language discovery and the API's own message dictionary. Public and uncached-by-token on purpose:
an unauthenticated client that has just failed to reach the API is exactly who needs the
dictionary, so requiring a token would make it unavailable in the one case it exists for. Both
responses are cached for an hour — the copy changes only on deploy.

## Webhooks

> The domain behind these routes: [`webhooks`](../modules/webhooks.md) · routes and middleware: `src/modules/webhooks/routes.ts`

Subscription CRUD (`/webhooks/subscriptions`, including secret rotation), the delivery log (`GET /webhooks/deliveries`) and the event catalogue (`GET /webhooks/events`, served from `asyncapi.public.yaml`). Reachable by a session, an API key or a personal token, but for one: `GET /webhooks/subscriptions/{id}/secrets/{secretId}` answers one living secret to a signed-in person only, after a [fresh sign-in with a code](../modules/webhooks.md#reading-a-secret-again).

## API keys

> The domain behind these routes: [`api-keys`](../modules/api-keys.md) · routes and middleware: `src/modules/api-keys/routes.ts`

Mint, list, read one and revoke machine credentials (`/api-keys`), each behind `read:ApiKey`, `create:ApiKey` or `delete:ApiKey`. Only a digest of the token is stored.

## Personal tokens

> The domain behind these routes: [`personal-tokens`](../modules/personal-tokens.md) · routes and middleware: `src/modules/personal-tokens/routes.ts`

A person's own tokens (`/account/personal-tokens`: list, read one, what a creation accepts, create, revoke) and the staff door (`GET /personal-tokens`, filtered by `credential` and `owner`, and `DELETE /personal-tokens/{id}`). A session only: a token never manages tokens. Only a digest of the token is stored.

## Audit

> The domain behind these routes: [`audit-logs`](../modules/audit-logs.md) · routes and middleware: `src/modules/audit-logs/routes.ts`, `src/modules/audit-logs/account-routes.ts`

Two reads. `GET /audit`, behind `read:AuditLog`, is the queryable trail, kept for the window its TTL index enforces. `GET /account/consultations` (mounted at `/account`) is the caller's own list of when staff opened their data: a session or a personal token holding `read:Account`; an API key gets 401.

## Antibot

> The domain behind these routes: [`antibot`](../modules/antibot.md) · routes and middleware: `src/modules/antibot/routes.ts`

`antibot` on `GET /config` says which human-challenge provider is active; `GET /antibot/challenge` issues the work a self-hosted provider asks for.

## Realtime

Realtime is server → client only, via Server-Sent Events on `GET /observability/events` — ordinary Express routes, so all the usual middleware applies. Event names and payload shapes come from `asyncapi.yaml`; see [Observability Endpoints](./observability.md).

There is no WebSocket endpoint. SSE covers the push case without upgrade handling and works unchanged with several copies, since each stream is served entirely by the copy that accepted it. The notifications stream has a Redis pub/sub backplane, so a frame written in another process still reaches it (how); the observability stream does not. Adding bidirectional messaging means adding `ws` plus an `'upgrade'` listener on the HTTP server in `src/app.ts`, since a connection is pinned to one copy.

## Notes

> The domain behind these routes: [`notes`](../modules/notes.md) · routes and middleware: `src/modules/notes/routes.ts`

A note's life is `draft`, `published`, `archived`: each step is its own route (`POST /notes/{id}/publish`, `/archive`, `/unarchive`), not a field a client sets, so the guard of a transition is the guard of one URL. `PUT` and `PATCH` change the content, never the status. Every write needs the sign-in the deployment has: whichever sign-in module the deployment ships (an admin key as a bearer token, a session, or an API key or a personal token holding the rule where the deployment ships them), and a request without it answers 401.

## Read next

- [Observability Endpoints](./observability.md)
- [API overview](../build/api-contracts.md#rest-patterns-used-here)
- [OpenAPI Workflow](../build/openapi-workflow.md)
