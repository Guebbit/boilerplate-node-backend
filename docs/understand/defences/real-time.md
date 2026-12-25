---
type: concept
audience: [developer, architect]
---

# Real-time and messaging

WebSockets, SSE and brokers. The family exists because a long-lived connection breaks an
assumption every HTTP guard quietly relies on: **that authorization is decided once per request.**
A socket is authorized once and then lives for hours, during which the role can change, the token
can be revoked, and the messages keep arriving.

One surface here, Server-Sent Events, through the kernel's stream helper. A build mounts a stream only where a module adds one, and it inherits what this page says. SSE rather than WebSocket is itself the design
decision most of this page rests on.

## Why SSE, and why that closes half the family

SSE is **one-way**: the server writes, the client never sends. That is not a limitation worked
around, it is the property being bought — a channel with no inbound messages has no message
injection, no per-message authorization, and no message flood to rate-limit. It also rides ordinary
HTTP, so CORS, the origin allowlist and the cookie rules apply unchanged rather than needing a
parallel set for the upgrade handshake.

## Opening the stream

| Attack                         | How it works                                          | This boilerplate                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------ | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unauthenticated upgrade        | the handshake skips the middleware chain              | `requirePermissionViaCookie(key)` (each stream's own key) verifies the session cookie the sign-in module sets, and the sign-in module checks it against the stored session, so a revoked one is rejected — `kernel/middlewares/authorizations.ts#requirePermissionViaCookie`. The guard does not read `Origin`: the stream's own route mounts `requireAllowedOrigin` before it, which answers 403 to a foreign `Origin` and lets a request with none through — `infrastructure/http/middlewares/origin.ts` |
| Missing origin check           | any site can open the connection                      | `EventSource` is subject to CORS, and the allowlist is explicit rather than reflected — a foreign origin cannot read the stream — `app/security.ts`                                                                                                                                                                                                                                                                                                                                                        |
| Cross-site WebSocket hijacking | a cookie-authenticated upgrade with no `Origin` check | No surface: there is no WebSocket upgrade. The CORS answer above is what stands in for it.                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Unencrypted `ws://`            | plaintext traffic, no `wss://`                        | Not this repo's layer — TLS terminates at the reverse proxy the production compose file requires by binding to loopback — `compose.production.yaml`                                                                                                                                                                                                                                                                                                                                                        |

**Why this one endpoint authenticates by cookie**, even in `jwt` mode, where the rest of the API
takes an `Authorization: Bearer` header (refresh, logout and the provider-connect callback aside): the browser's `EventSource` cannot set headers. The cookie is
therefore verified more strictly than a bearer token would be — the sign-in module's own session check — rather than less. The reasoning is at
[Security](../security.md#why-the-sse-endpoints-authenticate-by-cookie).

## What travels on it

| Attack                            | How it works                                                       | This boilerplate                                                                                                                                                                                                                                                                                         |
| --------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authorization per message missing | auth checked at connect; later messages target another user's room | Same answer — there are no inbound messages, and the outbound ones are not addressed to a room.                                                                                                                                                                                                          |
| Message flood                     | DoS through the socket, with no per-connection limit               | Same answer for inbound. Outbound volume is set by what the server emits (a stream's own sampling), not by the client. The number of held streams is capped per account and per process (`NODE_SSE_MAX_STREAMS_PER_USER`, `NODE_SSE_MAX_STREAMS`): the extra open answers 429 or 503 with `Retry-After`. |

## The broker side

RabbitMQ is the other real-time surface, and it is not reachable from outside — see
[Data layer](data-layer.md#the-broker) for message validation and dead-lettering, and
[Reaching the store](data-layer.md#reaching-the-store) for why no port is published.

## Read next

- [Data layer](data-layer.md) — the broker half of this family
- [Authorization](authorization.md) — the permission rule this stream demands
- [Information disclosure](disclosure.md#logs-and-telemetry) — what the metrics surface reveals
