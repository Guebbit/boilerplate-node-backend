---
source: src/infrastructure/adapters/ssrf-guard.ts
generated_at: 2026-12-14T07:46:15.201996+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/ssrf-guard.ts

## Purpose
SSRF guard for outbound requests the server makes on someone else's behalf (today: outbound webhooks and avatar re-hosting). It enforces **resolve, then validate, then pin**, so a second DNS lookup can never return a different answer once a target is chosen (the DNS-rebinding TOCTOU). It lives in infrastructure because it does DNS I/O. Range rationale and what is left to callers (redirects, timeouts) are documented in `docs/understand/defences/ssrf.md`.

## Key elements
- **`SsrfRefusalReason`**: union of refusal causes: `invalid-url`, `insecure-scheme`, `credentials-in-url`, `dns-resolution-failed`, `unsafe-address`, `unsafe-port`. Callers and tests can branch on it.
- **`SsrfRefusedError`**: `Error` subclass with a `reason: SsrfRefusalReason` field.
- **`SafeOutboundTarget`**: result of a successful check, with these fields:
  - `hostname` (brackets stripped, for logging)
  - `resolvedAddress`
  - `lookup`, a `LookupFunction` to pass as `https.request`'s `lookup` option so the connection is pinned to the validated address.
- **`resolveSafeOutboundTarget`**: main entry point. It resolves the URL, validates every address, and returns a pinned `SafeOutboundTarget`. It fails closed, so any unsafe address refuses the whole hostname. It rejects with `SsrfRefusedError` instead of throwing synchronously, even for URL-parse refusals. It accepts an optional `signal` for the caller's total time budget. Its body falls outside the visible portion of the source.
- Internal helpers:
  - `parseOutboundUrl`: no-I/O checks. Requires an `https:` scheme and no embedded username/password. Neither check has any exemption, not even for the demo host. `new URL()` normalizes decimal, octal and hex IPv4 literals to dotted-decimal.
  - `isPortAllowed`: allows 443 (also the default when no port is given) plus ports in `NODE_OUTBOUND_ALLOWED_PORTS` from `outboundConfig()`.
  - `isAddressUnsafe`: allowlist approach. A non-IP string is unsafe. Otherwise the third-party `ipaddr.js` package's `process` unwraps IPv4-mapped IPv6, and only the `unicast` range passes. The deprecated `::/96` block is refused explicitly, because `ipaddr.js` reports it as unicast.
  - `resolveAllAddresses`: a literal IP resolves to itself. A name is looked up with `resolve4` and `resolve6` via `Promise.allSettled`, so one family failing (e.g. `ENODATA`) doesn't hide the other. It throws `dns-resolution-failed` if neither yields an address. It races the lookup against `signal` when one is given.
  - `abortReason` / `rejectOnAbort`: turn an `AbortSignal` into a rejecting promise, because `resolve4`/`resolve6` take no signal.
  - `buildPinnedLookup`: returns a `lookup` that ignores the hostname and always answers with the validated address. It handles both the `{ all: true }` array callback shape and the single-address shape.

## Relationships
- **`./config`**: `outboundConfig()` supplies `NODE_OUTBOUND_ALLOWED_PORTS` for the port check.
- **`./ssrf-exemptions`**: `isSsrfExemptOrigin` is imported here. The visible code states the exemption only ever covers the address check, never scheme or credentials.
- **`./pinned-https`**: listed as a neighbor. It is presumably where the pinned `lookup` is consumed, but that isn't visible in the shown code.
- **Tests**: `tests/fuzz/ssrf-guard.fuzz.test.ts` (fuzz), `tests/cross-cutting/ssrf-conformance.test.ts` (conformance), and `tests/unit/infrastructure/adapters/ssrf-guard.test.ts` (unit), plus `pinned-https.test.ts` and `remote-image.test.ts` for the consumers.

## Notes
- The address check is an allowlist (`unicast` only), so unlisted special-purpose ranges (benchmarking, reserved, NAT64, 6to4, Teredo, site-local) are refused by default.
- Every resolved address is validated, not just the first, because an attacker needs only one private answer among several.
- `abortReason` duck-types on `.name`/`.message` rather than `instanceof Error`, because under Jest's VM sandbox the `DOMException` from `AbortSignal.timeout` is a cross-realm object that fails `instanceof`.
- Redirects and timeouts are deliberately left to the caller. Only DNS resolution honours the abort signal.
