---
source: tests/fuzz/ssrf-guard.fuzz.test.ts
source_sha256: 57381d2e4d307bd678dbe7b2c84ad82598446906973815e496be1406a7f5cc48
context_sha256: 779e82524f6ca8517d19afd03dcc9f9e00df295d1ef7eb6e4167e2db20045188
generated_at: 2026-12-25T00:46:12.178457+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/fuzz/ssrf-guard.fuzz.test.ts

## Purpose
A deterministic, table-driven test suite that runs `resolveSafeOutboundTarget` (the SSRF guard) against known-hostile URLs. These include private, loopback and link-local ranges (such as the cloud metadata endpoint), IPv6-mapped and tunnelled IPv4, obfuscated IPv4 literals, DNS names that resolve to private space, and URLs with credentials. It lives in `tests/fuzz/` at the top level, not under a module. The guard is infrastructure, so deleting a calling module must not delete the guard's only tests.

## Key elements
- **Mocked `node:dns/promises`**: `resolve4` and `resolve6` are `jest.fn()`s, so the suite never depends on a real DNS server.
- **`mockDns(v4, v6)`**: configures each resolver to resolve with an address array or reject with an `Error`. `v6` defaults to rejecting with `ENODATA`. A `beforeEach` resets both mocks.
- **Literal IP table (`it.each`)**: each entry must reject with `SsrfRefusedError` and `reason: 'unsafe-address'`. It covers:
  - RFC 1918 ranges, loopback, link-local/metadata, CGNAT, broadcast, unspecified and multicast.
  - IPv6 loopback, unique-local and link-local.
  - IPv4-mapped IPv6, decimal/octal/hex IPv4 literals, NAT64, 6to4 (including a 6to4-encoded metadata endpoint) and Teredo.
  - Other non-global ranges that a known-bad list would miss: `0.1.2.3`, benchmarking, class E, IETF assignments, documentation, local-use NAT64 and site-local.
- **Scheme/credential tests**: `http://` gives `insecure-scheme`, and `user:pass@` URLs give `credentials-in-url`. Both are refused without any DNS query.
- **DNS-answer tests**:
  - A private-only answer is refused.
  - A mix of public and private answers is refused (fail closed).
  - A private v4 answer with a public v6 answer is refused.
  - A public-only answer is accepted, and `resolvedAddress` is returned.
  - No resolvable records gives `dns-resolution-failed`.
- **Literal-IP test**: a public literal IPv4 is accepted without calling `resolve4` or `resolve6`.
- **Pinned lookup test**: the returned `target.lookup` answers with the validated address in both `{all: false}` and `{all: true}` forms. `resolve4` is called exactly once, so the lookup does not re-resolve.
- **Exempt origin tests**: `registerSsrfExemptOrigin('https://127.0.0.1:8443')` is set up in `beforeEach`, and `clearSsrfExemptOrigins()` runs in `afterEach`.
  - A different host is still refused, with `unsafe-port` or `unsafe-address`.
  - `http:` is still refused for the exempt host.
  - Once the exemption is cleared, the host is refused again with `unsafe-port`.

## Relationships
- `src/infrastructure/adapters/ssrf-guard.ts`: provides `resolveSafeOutboundTarget` and `SsrfRefusedError`, which are the system under test. The 6to4 and Teredo cases target its `embeddedIPv4()` handling.
- `src/infrastructure/adapters/ssrf-exemptions.ts`: provides `registerSsrfExemptOrigin` and `clearSsrfExemptOrigins`, used to test the exemption behaviour of the guard.

## Notes
- The cases are a fixed table, not `fast-check` arbitraries. Each case has one correct answer, and the inputs are known bypass techniques.
- Calling modules keep their own fuzz tests for delivery concerns (redirect, timeout, plain HTTP). This file covers only the guard.
- Exempt-origin tests use literal IPs because literals skip DNS, so they need no `mockDns`.
- Exemptions cover the whole origin (scheme, host and port), which is why a non-matching port gives `unsafe-port`.
- The `jest.mock` is hoisted, so the file reads the mock through `require` (with an eslint disable) to configure per-test answers.
- Design rationale is documented in `docs/understand/defences/ssrf.md#ranges-refused-and-why`.
