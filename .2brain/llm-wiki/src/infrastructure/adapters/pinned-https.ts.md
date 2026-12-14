---
source: src/infrastructure/adapters/pinned-https.ts
source_sha256: 8693d413b749f27eea9bfd3f765e348436619641f6e96d48e37e9268a0ffaa66
context_sha256: d90e5ad6425df163b56c001d12ffd87d6c23dbff7452ad3aaaa342092bc097ab
generated_at: 2026-12-14T07:44:51.876547+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/pinned-https.ts

## Purpose
Provides the single outbound HTTPS path for URLs supplied by users or providers (webhook delivery and avatar download). Each request is SSRF-checked, DNS-pinned to the validated address, and never redirected. It lives in its own file so that `ssrf-guard.ts` can be mocked whole in `remote-image.test.ts` while the request logic stays a separate seam.

## Key elements
- **`PinnedHttpsRequestOptions`**: options interface with `method`, optional `headers`, optional string `body` (the caller sets its `content-length`), and a required `signal` (`AbortSignal`) that covers DNS resolution, the connection and the response wait.
- **`pinnedHttpsRequest(rawUrl, options)`**: returns a `Promise<IncomingMessage>` that resolves once the response headers arrive.
  - It first calls `resolveSafeOutboundTarget(rawUrl, signal)`.
  - It then issues a `node:https` request using the guard's `target.hostname` and `target.lookup`. The port is taken from the URL, defaulting to 443. The path is the pathname plus the query string.
  - It writes `body` and ends the request. Request errors reject the promise.

## Relationships
- **`ssrf-guard.ts`**: supplies `resolveSafeOutboundTarget`, which validates the URL (only `https:` passes) and returns the hostname and pinned `lookup`. A refusal surfaces as a rejected `SsrfRefusedError`.
- **`remote-image.ts`**: the avatar-download side of the "one outbound path". The header names the avatar download as a caller, so the file is expected to use this function.
- **`provider-registry.ts`**: the header names webhook delivery as a caller. That is the likeliest link to this neighbor, though the file content here does not show it.
- **`pinned-https.test.ts`**: the unit tests for this module.

## Notes
- DNS is resolved and validated before connecting, and the socket is pinned to that address, so a second DNS answer cannot reach a private range.
- `hostname` is the original host rather than the IP, so TLS SNI and certificate verification check the real name.
- Redirects are never followed. A 3xx comes back as an ordinary response and the caller must refuse it.
- The response body is not read here. The caller must drain or cap it.
- Aborting the `signal` destroys the request with an `AbortError`.
- The module header notes that `remote-image.test.ts` mocks `ssrf-guard.ts` whole, which is why the request lives here rather than alongside the guard.
