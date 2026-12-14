---
source: tests/fuzz/ssrf-guard.fuzz.test.ts
source_sha256: 2f4024b4a03a5092f88d8f54c52a18799c5fea6c67dfe9a3c0ea936e15952833
context_sha256: 779e82524f6ca8517d19afd03dcc9f9e00df295d1ef7eb6e4167e2db20045188
generated_at: 2026-12-14T08:35:26.980750+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/fuzz/ssrf-guard.fuzz.test.ts

## Purpose
A deterministic, table-driven Jest suite that exercises the SSRF guard (`resolveSafeOutboundTarget`) against known hostile URLs and bypass techniques. It lives under the shared `tests/fuzz/` directory rather than a module's own fuzz folder because the guard is infrastructure: deleting a calling module must not delete the guard's only tests. A caller module's fuzz test keeps the delivery-specific cases (redirect, timeout, plain HTTP).

## Key elements
- **Literal-IP `it.each` table**: each URL must reject with `SsrfRefusedError` and `reason: 'unsafe-address'`. Covers:
  - RFC 1918, loopback, link-local (including the cloud metadata endpoint), CGNAT, broadcast, unspecified and multicast addresses.
  - IPv6 loopback, ULA, link-local and site-local, and IPv4-mapped IPv6.
  - Decimal, octal and hex IPv4 encodings.
  - NAT64, local-use NAT64, 6to4 (including one encoding the metadata endpoint) and Teredo literals.
  - Non-public ranges a known-bad list would miss: "this network", benchmarking, class E, IETF assignments and documentation.
- **Scheme/credential block**: `http://` gives `insecure-scheme`, `user:pass@` gives `credentials-in-url`, and a non-URL string gives `invalid-url`. For the first two, `resolve4` is asserted not to have been called.
- **DNS block**: a hostname resolving only to a private address is refused. So is one with any private address among several (fail closed), and one with a private v4 answer next to a public v6 answer. A public-only answer is accepted, and failure of both record types gives `dns-resolution-failed`.
- **Literal IP and DNS**: a public literal IPv4 is accepted with no `resolve4`/`resolve6` call.
- **Pinned lookup block**: `target.lookup` returns the validated address for both `{ all: false }` and `{ all: true }`. `resolve4` is called exactly once, so there is no re-resolution.
- **Exempt-origin block**: registers `https://127.0.0.1:8443` and checks the exemption covers only the exact origin. Another port or host gives `unsafe-port` (or `unsafe-address` without a port), `http:` gives `insecure-scheme`, and credentials give `credentials-in-url`. Clearing the exemption restores refusal (`unsafe-port`).
- **`mockDns(v4, v6?)`**: helper that sets `resolve4`/`resolve6` to resolve to an array or reject with an Error. `v6` defaults to rejecting with `ENODATA`.

## Relationships
- **`src/infrastructure/adapters/ssrf-guard.ts`**: the system under test. Imports `resolveSafeOutboundTarget` and `SsrfRefusedError`.
- **`src/infrastructure/adapters/ssrf-exemptions.ts`**: imports `registerSsrfExemptOrigin` and `clearSsrfExemptOrigins` to set up and tear down the exemption cases (`beforeEach`/`afterEach`).

## Notes
- `node:dns/promises` is mocked with `jest.fn()` for `resolve4`/`resolve6`, so the suite never touches real DNS. `beforeEach` resets both mocks.
- The exempt-origin tests use literal IPs, because the guard returns literals without calling `resolve4`/`resolve6`. No `mockDns` call is needed there.
- The table is deliberately not a `fast-check` arbitrary. Each case has a single correct answer, and the inputs that matter are known bypass techniques.
- 6to4 and Teredo cases exist because `embeddedIPv4()` never unwraps them, so they would otherwise look like ordinary global addresses.
- Doc reference: `docs/understand/defences/ssrf.md#ranges-refused-and-why`.
