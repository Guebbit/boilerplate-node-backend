---
source: tests/fuzz/ssrf-guard.fuzz.test.ts
source_sha256: 2f4024b4a03a5092f88d8f54c52a18799c5fea6c67dfe9a3c0ea936e15952833
context_sha256: 779e82524f6ca8517d19afd03dcc9f9e00df295d1ef7eb6e4167e2db20045188
generated_at: 2026-12-14T13:05:17.932805+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/fuzz/ssrf-guard.fuzz.test.ts

## Purpose
Jest test suite that runs `resolveSafeOutboundTarget` (the SSRF guard) against a deterministic table of hostile URLs. It covers private, loopback and link-local ranges (including the cloud metadata endpoint), IPv6-mapped, 6to4, Teredo and NAT64 literals, decimal/octal/hex IPv4 forms, DNS names that resolve to private space, and credentials in URLs. It sits under `tests/fuzz/`, not under a module's own fuzz directory. The guard is infrastructure, so deleting a calling module must not delete the guard's only tests.

## Key elements
- **`mockDns(v4, v6?)`**: configures the mocked `resolve4`/`resolve6` to resolve with an array or reject with an `Error`. `v6` defaults to an `ENODATA` rejection.
- **`jest.mock('node:dns/promises')`**: replaces `resolve4` and `resolve6` with `jest.fn()`s, so the suite never depends on a real DNS server. A `beforeEach` resets them.
- **Literal IP table (`it.each`)**: about 30 literals, each expected to reject with `SsrfRefusedError` and `reason: 'unsafe-address'`. It includes:
  - RFC 1918, loopback, link-local, CGNAT, broadcast, unspecified and multicast addresses.
  - IPv6 loopback, ULA and link-local.
  - IPv4-mapped, NAT64, 6to4 and Teredo forms.
  - Non-routable ranges that a known-bad list would miss: `0.1.2.3`, benchmarking, class E, IETF assignments, documentation, local-use NAT64 and site-local.
- **Scheme and credentials tests**: expect `insecure-scheme` for `http://`, `credentials-in-url` for `user:pass@`, and `invalid-url` for non-URLs. The first two also assert that no DNS query was made.
- **DNS-answer tests**: refuse if any resolved address is private (fail closed), including a private v4 answer next to a public v6 one. Public answers are accepted. If neither record type resolves, the reason is `dns-resolution-failed`.
- **Literal-IP test**: a public literal IPv4 is accepted with no `resolve4`/`resolve6` calls.
- **Pinned lookup test**: `target.lookup` answers the already-validated address, in both `{all:false}` and `{all:true}` shapes. It never re-resolves, and `resolve4` is called exactly once.
- **Exempt origin tests**: register `https://127.0.0.1:8443` and check that the exemption covers the whole origin only.

## Relationships
- **`ssrf-guard.ts`**: the unit under test. The file imports `resolveSafeOutboundTarget` and `SsrfRefusedError` from it. It checks the `reason` codes `unsafe-address`, `insecure-scheme`, `credentials-in-url`, `invalid-url`, `dns-resolution-failed` and `unsafe-port`. It also checks `resolvedAddress` and the pinned `lookup` on the returned target. The header points to that module's docblock for why 6to4 and Teredo literals matter (`embeddedIPv4()` never unwraps them).
- **`ssrf-exemptions.ts`**: supplies `registerSsrfExemptOrigin` and `clearSsrfExemptOrigins`. They are used in the exempt-origin block's `beforeEach`/`afterEach`, and the last test calls `clearSsrfExemptOrigins` itself.

## Notes
- The table is deliberately not a `fast-check` arbitrary. Every case has one correct answer, and the useful inputs are known bypass techniques.
- Exempt-origin tests use literal IPs, so they need no `mockDns`. The guard returns a literal straight back without calling DNS.
- An exemption covers the whole origin: scheme, host and port. A different port or host on an exempt origin gives `unsafe-port`, and a non-exempt private host without a port gives `unsafe-address`. `http:` and URL credentials are still refused for the exempted host. After the exemption is cleared, the former origin gives `unsafe-port`.
- The module's own fuzz test keeps redirect, timeout and plain-HTTP delivery cases. The header refers to `docs/understand/defences/ssrf.md#ranges-refused-and-why`.
