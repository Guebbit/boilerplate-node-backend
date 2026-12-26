---
source: src/infrastructure/adapters/ssrf-guard.ts
source_sha256: 88fcc777041b245212e78d587756e460468a8fff16dc146ef25ab9ba5f383050
context_sha256: 127b94c8d9500bde7908279c342b2104358274dd11468807026427ebe5b07ded
generated_at: 2026-12-24T23:30:09.098495+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/ssrf-guard.ts

## Purpose
SSRF guard for outbound requests this server makes on behalf of a person-supplied URL (e.g. an outbound webhook, an avatar re-host). It follows resolve, then validate, then pin, so a second DNS lookup can't return a different answer once a target is chosen (the DNS-rebinding TOCTOU). It lives in infrastructure because it does DNS I/O. Range rationale and caller responsibilities (redirects, timeouts) are documented in `docs/understand/defences/ssrf.md`.

## Key elements
- `SsrfRefusalReason`: union of refusal causes: `invalid-url`, `insecure-scheme`, `credentials-in-url`, `dns-resolution-failed`, `unsafe-address`, `unsafe-port`.
- `SsrfRefusedError`: `Error` subclass carrying a typed `reason`, so callers and tests can branch on why a URL was refused.
- `SafeOutboundTarget`: result of a successful check. It has `hostname` (brackets stripped), `resolvedAddress` (the one validated address) and `lookup`, a Node `LookupFunction` meant to be passed as the `lookup` option of an HTTPS request so the connection is pinned to that address.
- `parseOutboundUrl` (internal): parses the URL and refuses anything that isn't `https:` or that embeds credentials. These checks need no I/O, so they run before any DNS query. Relies on WHATWG `new URL()` to normalize decimal, octal and hex IPv4 forms to dotted-decimal.
- `isPortAllowed` (internal): allows 443 (also the default) or ports listed in `outboundConfig().NODE_OUTBOUND_ALLOWED_PORTS`.
- `isAddressUnsafe` (internal): allowlist check. Only the `unicast` range (as classified by the third-party `ipaddr.js` package) passes. Non-IP strings are refused, IPv4-mapped IPv6 is unwrapped via `ipaddr.process`, and the deprecated `::/96` block is refused explicitly by CIDR.
- `resolveAllAddresses` (internal): returns a literal IP as-is. Otherwise it runs `resolve4` and `resolve6` via `Promise.allSettled`, so one record type failing doesn't hide the other. It throws `dns-resolution-failed` if neither yields an address, and can be raced against an `AbortSignal`.
- `abortReason` and `rejectOnAbort` (internal): make the DNS lookups honour the caller's abort signal, since `node:dns/promises` `resolve4`/`resolve6` take no `signal`. `abortReason` duck-types `name`/`message` instead of using `instanceof Error`, to survive Jest's cross-realm `DOMException`.
- `buildPinnedLookup` (internal): returns a `lookup` that ignores the requested hostname and always answers with the validated address. It handles both the `{ all: true }` array form and the single-address form.
- `resolveSafeOutboundTarget`: the main entry point (its body is not shown in the visible portion of the file). It resolves the URL, validates every resolved address, and returns a pinned `SafeOutboundTarget`. It fails closed and rejects with `SsrfRefusedError` for every refusal, including the synchronous parse failures, so callers can use a single `.catch()`.

## Relationships
- `./config`: `outboundConfig()` supplies `NODE_OUTBOUND_ALLOWED_PORTS` for the port check.
- `./ssrf-exemptions`: `isSsrfExemptOrigin` is imported to exempt certain origins. Per the comments, the exemption covers only the address check. The scheme and credentials rules are never exempted.
- `./pinned-https`: a neighbor in the dependency graph. The `lookup` pin on `SafeOutboundTarget` is designed for use with an HTTPS request, and `pinned-https.test.ts` covers that pairing.
- Tests: `ssrf-guard.test.ts` (unit), `ssrf-guard.fuzz.test.ts` (fuzz), `ssrf-conformance.test.ts` (cross-cutting) and `remote-image.test.ts` (an image-fetching consumer).

## Notes
- Every resolved address is checked, not just the first. One unsafe address refuses the whole hostname.
- Only the DNS lookup honours the abort signal. Redirects and timeouts are left to the caller.
- The `Stryker disable` comments mark mutation-testing exclusions for equivalent mutants.
