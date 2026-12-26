---
source: src/infrastructure/adapters/pinned-https.ts
source_sha256: 8693d413b749f27eea9bfd3f765e348436619641f6e96d48e37e9268a0ffaa66
context_sha256: 34ec44ad3eee0951c7ef9ee7e12540d74c95abf4c5970b34ed63ec40ce4db671
generated_at: 2026-12-24T23:42:33.195199+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/pinned-https.ts

## Purpose
This file is the single outbound path for a URL that a user or provider supplied. Each request is SSRF-checked, DNS-pinned and never redirected. Webhook delivery and the avatar download both use it. It is a separate file so that `ssrf-guard.ts` can be mocked whole in `remote-image.test.ts` while the request code stays on its own seam.

## Key elements
- `PinnedHttpsRequestOptions` is the options interface for one request:
  - `method`
  - `headers?`
  - `body?`, written as given. The caller sets `content-length`.
  - `signal`, the caller's total budget. It aborts DNS resolution, the connection and the response wait.
- `pinnedHttpsRequest(rawUrl, options)` returns `Promise<IncomingMessage>`, resolved once the response headers arrive.
  1. It calls `resolveSafeOutboundTarget(rawUrl, signal)`.
  2. It then issues a `node:https` request using the guard's `target.hostname` and `target.lookup`.
  3. The port is taken from the URL, or defaults to 443.
  4. The path is `pathname + search`.

## Relationships
- `ssrf-guard.ts` supplies `resolveSafeOutboundTarget`. It resolves and validates the host and returns the hostname and a pinned `lookup`. A refusal surfaces as a rejected `SsrfRefusedError`.
- `remote-image.ts` (the avatar download) and `webhook-delivery.ts` are the callers named in the module doc.
- `provider-registry.ts` is a graph neighbor. This file's content shows no direct interaction with it.
- `docs/understand/defences/ssrf.md#making-the-server-fetch` is the referenced design doc.
- `tests/unit/infrastructure/adapters/pinned-https.test.ts` covers this file.

## Notes
- The guard validates the host first. The socket is then pinned to that address, so a second DNS answer can't reach a private range.
- `hostname` stays the original host, not the IP. TLS SNI and certificate verification therefore check the name, and only the socket address is pinned.
- Redirects are never followed. A 3xx comes back as an ordinary response for the caller to refuse.
- The response body is not read here. The caller must drain or cap it.
- Aborting the signal destroys the request with an `AbortError`.
- Only `https:` URLs pass the guard.
