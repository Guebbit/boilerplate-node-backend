---
source: tests/fuzz/ssrf-guard.fuzz.test.ts
source_sha256: 57381d2e4d307bd678dbe7b2c84ad82598446906973815e496be1406a7f5cc48
context_sha256: 779e82524f6ca8517d19afd03dcc9f9e00df295d1ef7eb6e4167e2db20045188
generated_at: 2026-12-24T23:36:32.484584+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/fuzz/ssrf-guard.fuzz.test.ts

## Purpose
A deterministic table-driven test suite for the SSRF guard, `resolveSafeOutboundTarget`. It runs the guard against known hostile URLs: private, loopback and link-local ranges, IPv6-mapped and transition-encoded IPv4, non-canonical IPv4 literals, DNS names that resolve to private space, and credentials in the URL. It lives here, not under a module's `tests/fuzz/`, because the guard is infrastructure. Deleting a calling module must not delete the guard's only tests.

## Key elements
- **`mockDns(v4, v6?)`**: helper that configures the mocked `resolve4`/`resolve6`. Each argument is an address array or an `Error`, which becomes a rejection. `v6` defaults to an `ENODATA` error.
- **`jest.mock('node:dns/promises')`**: replaces `resolve4`/`resolve6` so the suite never depends on a real DNS server. A `beforeEach` resets both mocks.
- **Literal IP hostiles (`it.each`)**: each URL must reject with `SsrfRefusedError` and reason `unsafe-address`. Cases include:
  - RFC 1918, loopback, link-local (the `169.254.169.254` metadata endpoint), CGNAT, broadcast, unspecified and multicast.
  - IPv6 loopback, unique-local and link-local.
  - IPv4-mapped IPv6, and decimal, octal and hex IPv4 forms.
  - NAT64, 6to4 (including one encoding the metadata endpoint) and Teredo.
  - Other non-public ranges: "this network", benchmarking, class E, IETF assignments, documentation, local-use NAT64 and site-local.
- **Scheme and credential tests**: `http://` is refused with `insecure-scheme`. Credentials in the URL are refused with `credentials-in-url`. Neither triggers a DNS query.
- **Hostname DNS tests**:
  - A single private answer is refused.
  - One private answer among several is refused (fail closed).
  - A private v4 answer with a public v6 answer is refused.
  - A public-only answer is accepted, with `resolvedAddress` set.
  - Failure of both record types gives `dns-resolution-failed`.
- **Literal-IP test**: a public literal IPv4 is accepted and neither `resolve4` nor `resolve6` is called.
- **Pinned lookup test**: `target.lookup` answers with the validated address for both `{ all: false }` and `{ all: true }`. DNS is consulted only once, during the resolve.
- **Exempt origin tests**: with `https://127.0.0.1:8443` registered, a different host is still refused, `http:` is still refused, and clearing the exemption brings back the refusal.

## Relationships
- **`ssrf-guard.ts`**: the system under test. The file imports `resolveSafeOutboundTarget` and `SsrfRefusedError` from it. The 6to4/Teredo cases target its `embeddedIPv4()` handling, which the header comment says never unwraps those literals.
- **`ssrf-exemptions.ts`**: the file imports `registerSsrfExemptOrigin` and `clearSsrfExemptOrigins` to test origin exemptions. The tests run against the guard, with the exemption registry cleared in `afterEach`.

## Notes
- The table is deliberately not a `fast-check` arbitrary. Every case has one correct answer, and the inputs that matter are the known bypass techniques.
- Exempt-origin tests use literal IPs so `resolveAllAddresses` returns them without DNS, which means no `mockDns` is needed.
- The exemption covers the whole origin (scheme, host and port). With no exemption registered, `127.0.0.1:8443` is refused as `unsafe-port`. A non-exempt private host on the same port is also refused as `unsafe-port`, while on the default port it is refused as `unsafe-address`.
- The module's own fuzz test keeps the delivery concerns (redirect, timeout, plain HTTP). This file covers only the guard.
- Further rationale is in `docs/understand/defences/ssrf.md#ranges-refused-and-why`.
