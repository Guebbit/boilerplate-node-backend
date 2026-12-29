---
source: src/infrastructure/adapters/pinned-https.ts
source_sha256: 8693d413b749f27eea9bfd3f765e348436619641f6e96d48e37e9268a0ffaa66
context_sha256: c77daa0d8d5a861f2f46569eeca97d5968a478525718ad4602c843e8b9c15682
generated_at: 2026-12-29T06:03:32.500970+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/pinned-https.ts

## Purpose
This file is the single outbound HTTPS path for URLs supplied by a user or a provider. Every request is SSRF-checked and DNS-pinned, and redirects are never followed. Webhook delivery and the avatar download both use it. It is a separate file so that `ssrf-guard.ts` can be mocked whole in `remote-image.test.ts`, and keeping the request here preserves that seam.

## Key elements
- **`PinnedHttpsRequestOptions`** is the options interface:
  - `method`: the HTTP method.
  - `headers?`: optional request headers.
  - `body?`: an optional string body, written as given. The caller must set `content-length`.
  - `signal`: the caller's `AbortSignal`. It covers DNS resolution, the connection and the response wait.
- **`pinnedHttpsRequest(rawUrl, options)`** returns `Promise<IncomingMessage>`. It resolves once the response headers arrive. It works in this order:
  1. It calls `resolveSafeOutboundTarget(rawUrl, signal)` to validate the host.
  2. It issues a `node:https` request whose `lookup` is the guard's pinned lookup.
  3. It uses the original hostname (not the IP) so TLS SNI and certificate checks verify the name.
  4. It defaults the port to 443 and sends `pathname + search` as the path.
  5. It passes `signal` to the request and ends the request with `body`.

## Relationships
- **`ssrf-guard.ts`**: supplies `resolveSafeOutboundTarget`, which returns the `hostname` and the pinned `lookup`. If the guard refuses, `pinnedHttpsRequest` rejects with `SsrfRefusedError`.
- **`remote-image.ts`** (avatar download) and **`webhook-delivery.ts`** (webhook transport): the callers, per the module doc. They are responsible for handling any 3xx response and for draining or capping the body.
- **`provider-registry.ts`**: a graph neighbor. This file shows no direct interaction with it.
- **`pinned-https.test.ts`**: the unit tests for this module.

## Notes
- Redirects are not followed. A 3xx comes back as an ordinary response, and the caller must refuse it.
- The response body is not read here. The caller must consume or cap it.
- Only `https:` URLs pass the guard.
- The guard validates the address before the socket is pinned to it. A second DNS answer therefore cannot point the connection at a private range.
- Aborting the signal destroys the request with an `AbortError`.
