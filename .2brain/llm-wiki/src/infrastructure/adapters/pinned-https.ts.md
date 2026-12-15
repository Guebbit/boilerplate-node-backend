---
source: src/infrastructure/adapters/pinned-https.ts
source_sha256: 8693d413b749f27eea9bfd3f765e348436619641f6e96d48e37e9268a0ffaa66
context_sha256: 34ec44ad3eee0951c7ef9ee7e12540d74c95abf4c5970b34ed63ec40ce4db671
generated_at: 2026-12-14T10:35:24.746103+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/pinned-https.ts

## Purpose
Provides the single outbound HTTPS path for URLs supplied by a user or provider. Each request is SSRF-checked, DNS-pinned to the validated address, and never redirected. Webhook delivery and the avatar download both use it. It lives in its own file so that `ssrf-guard.ts` can be mocked whole by `remote-image.test.ts` while the request itself stays behind that seam.

## Key elements
- `PinnedHttpsRequestOptions`: the options interface for one request.
  - `method`: the HTTP method.
  - `headers?`: optional request headers.
  - `body?`: optional string body, written as given. The caller sets `content-length`.
  - `signal`: the caller's `AbortSignal`, which covers DNS resolution, the connection and the response wait.
- `pinnedHttpsRequest(rawUrl, options)`: returns a `Promise<IncomingMessage>` that resolves once the response headers arrive.
  1. It calls `resolveSafeOutboundTarget(rawUrl, signal)` first.
  2. It then issues a `node:https` request using the guard's `hostname` and `lookup`, with port `url.port` or 443, and the path plus query taken from the URL.
  3. It writes the body with `end(body)`.
  4. Socket `error` events reject the promise.

## Relationships
- `ssrf-guard.ts`: supplies `resolveSafeOutboundTarget`, which validates the URL (only `https:` passes) and returns the `hostname` and pinned `lookup`. A refusal surfaces as a rejected `SsrfRefusedError`.
- `remote-image.ts` and `webhook-delivery.ts`: callers, per the module doc (the avatar download and webhook delivery).
- `docs/understand/defences/ssrf.md`: the design write-up, referenced via `@see` (section "making-the-server-fetch").
- `tests/unit/infrastructure/adapters/pinned-https.test.ts`: the unit tests for this file.
- `provider-registry.ts`: a graph neighbor, but the file content shows no direct interaction with it.

## Notes
- `hostname` is the original host, not the pinned IP. TLS SNI and certificate verification therefore check the real name, and only the socket address is pinned.
- Redirects are never followed. A 3xx comes back as an ordinary response, and the caller must refuse it.
- The response body is not read here. The caller must drain or cap it.
- Aborting the signal destroys the request with an `AbortError`.
