---
source: src/infrastructure/adapters/ssrf-guard.ts
generated_at: 2026-12-19T04:38:37.960131+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/ssrf-guard.ts

## Purpose
SSRF guard for outbound requests the server makes on someone else's behalf, such as a user-supplied webhook URL or an avatar re-host. It resolves DNS first, then validates every resolved address, then pins the connection to the validated address. A second DNS lookup therefore can't return a different answer (DNS-rebinding TOCTOU). It lives in infrastructure because it does DNS I/O. Range rationale and what is left to the caller (redirects, timeouts) are documented in `docs/understand/defences/ssrf.md`.

## Key elements
- `SsrfRefusalReason`: union of `'invalid-url' | 'insecure-scheme' | 'credentials-in-url' | 'dns-resolution-failed' | 'unsafe-address' | 'unsafe-port'`. Callers and tests branch on it.
- `SsrfRefusedError`: `Error` subclass with a readonly `reason`.
- `SafeOutboundTarget`: result type with `hostname` (brackets stripped, for logging), `resolvedAddress`, and a `lookup` (`net.LookupFunction`). The `lookup` is meant for the `lookup` option of an HTTPS request, so the connection uses the validated address instead of re-resolving.
- `resolveSafeOutboundTarget`: the main entry point. It resolves the URL, validates every address and returns a pinned target. It rejects with `SsrfRefusedError` for every refusal rather than throwing synchronously, and takes an optional `signal` for the caller's total budget. Its body is cut off in the visible source, so its exact behavior isn't covered here.
- Internal helpers:
  - `parseOutboundUrl`: runs the I/O-free checks. It refuses an unparseable URL, a non-`https:` scheme, and embedded username/password.
  - `isPortAllowed`: allows 443 (or an omitted port) plus the ports in `outboundConfig().NODE_OUTBOUND_ALLOWED_PORTS`.
  - `isAddressUnsafe`: allowlist check. Only the `unicast` range reported by the `ipaddr.js` package passes. Non-IP strings are refused, IPv4-mapped IPv6 is unwrapped, and `::/96` is refused explicitly.
  - `resolveAllAddresses`: a literal IP resolves to itself. A name is looked up with `resolve4` and `resolve6` via `Promise.allSettled`, so a failure of one doesn't hide the other. It raises `dns-resolution-failed` if neither returns anything.
  - `rejectOnAbort` and `abortReason`: race the DNS lookup against an `AbortSignal`, because `resolve4`/`resolve6` take no signal.
  - `buildPinnedLookup`: returns a `lookup` that ignores the hostname and answers with the one validated address. It supports both the `{ all: true }` array callback shape and the single-address shape.

## Relationships
- `./config`: `outboundConfig()` supplies `NODE_OUTBOUND_ALLOWED_PORTS` for the port check.
- `./ssrf-exemptions`: imports `isSsrfExemptOrigin`. Per the comments, the exemption only ever covers the address check. The scheme and credentials rules are never exempted. The use of the import is in the part of the file not shown.
- `./pinned-https`: a neighbor in the dependency graph. The `lookup` pin is designed to be passed to an HTTPS request's `lookup` option. The visible source doesn't show how `pinned-https` uses it.
- Tests: `ssrf-guard.test.ts` (unit), `ssrf-guard.fuzz.test.ts` (fuzz), `ssrf-conformance.test.ts` (cross-cutting), plus `pinned-https.test.ts` and `remote-image.test.ts`, which exercise it indirectly.

## Notes
- Fails closed. Any unsafe address among several resolved ones refuses the whole hostname, and a malformed address counts as unsafe.
- `new URL()` normalizes decimal, octal and hex IPv4 literals to dotted-decimal before the address check runs.
- `abortReason` duck-types `.name`/`.message` instead of using `instanceof Error`. Under Jest's VM sandbox, the `DOMException` from `AbortSignal.timeout` is cross-realm and fails `instanceof`.
- Credentials in a URL are rejected, not stripped, so a request never goes to a URL the owner didn't intend.
- The scheme rule has no development exception, not even for the demo host.
