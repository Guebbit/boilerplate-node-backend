---
source: tests/unit/infrastructure/adapters/ssrf-guard.test.ts
source_sha256: fb30bdec157c784e687e1915346da3093bd2d374fa4131525fe3be581d5ac904
context_sha256: 58385d8ba705b0dab48541359badebe7c2340d86fb57b063afc851074eac1fc9
generated_at: 2026-12-14T09:01:54.442849+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/ssrf-guard.test.ts

## Purpose
Unit test table for `resolveSafeOutboundTarget`, the SSRF guard for outbound URLs. It covers address rules, the port rule, scheme and credential checks, IPv6 embedding forms, DNS name resolution and pinning, the per-origin exemption, and abort-signal handling. DNS is fully mocked, so no case depends on a real resolver. The hostile-URL table lives in a separate fuzz file, `tests/fuzz/ssrf-guard.fuzz.test.ts`.

## Key elements
- **`jest.mock('node:dns/promises')`**: replaces `resolve4` and `resolve6` with `jest.fn()`.
- **`dns`**: typed handles `{ v4, v6 }` to the mocked resolvers. Both are reset in a top-level `beforeEach`.
- **`mockDns(v4, v6?)`**: scripts the A and AAAA answers. An `Error` argument becomes a rejection. The v6 default is a rejected `ENODATA`.
- **Test groups**, all `describe('resolveSafeOutboundTarget — …')`:
  - *IPv4-compatible `::/96`*: literals such as `[::7f00:1]` and `[::a9fe:a9fe]` are refused with `unsafe-address`.
  - *Port rule*:
    - Ports 22, 6379 and 8443 are refused with `unsafe-port`.
    - The default port and 443 are allowed.
    - `NODE_OUTBOUND_ALLOWED_PORTS` (set via `setEnvironment`) allows only the listed ports.
    - An exempt origin passes on its own port only.
  - *Scheme and credentials*:
    - Unparseable URLs are refused as `invalid-url`.
    - `http:` is refused as `insecure-scheme` without any DNS call.
    - Userinfo is refused as `credentials-in-url`, including on an exempt origin.
  - *Embedding forms*:
    - 6to4, NAT64 and Teredo addresses are refused even though the embedded IPv4 is public.
    - A public IPv4-mapped literal is judged by its inner IPv4, and `resolvedAddress` comes back as `::ffff:5db8:d707`.
    - A public IPv6 literal is pinned with the brackets stripped and family 6.
  - *Name resolution*:
    - A private v6 answer next to a public v4 answer is refused.
    - A missing family does not hide the other one.
    - With several public answers, the single pinned `lookup` answers both `{}` and `{ all: true }` call shapes.
    - A malformed DNS answer fails closed with `unsafe-address`.
  - *Origin exemption*:
    - An exempt name resolves and pins to its private address.
    - An exempt name that does not resolve is refused with `dns-resolution-failed`.
    - Subdomains, suffixes, prefixes, trailing-dot FQDNs and neighbouring literals are not exempt.
    - Hostname case is ignored.
    - A bracketed IPv6 literal origin can be exempted.
  - *Abort signal*:
    - An already-aborted signal rejects with the abort reason.
    - A non-Error reason is wrapped in an `Error` carrying its text.
    - A signal that fires while DNS is still pending rejects too. The pending-DNS case is cut off in the visible content.

## Relationships
- **`src/infrastructure/adapters/ssrf-guard.ts`**: the module under test. The tests use `resolveSafeOutboundTarget` and check its `reason` codes plus the returned `hostname`, `resolvedAddress` and `lookup` pin.
- **`src/infrastructure/adapters/ssrf-exemptions.ts`**: tests call `registerSsrfExemptOrigin` and `clearSsrfExemptOrigins` to set up and tear down the exemption list.
- **`tests/support/environment.ts`**: imported as `@tests/environment`. `setEnvironment` sets or clears `NODE_OUTBOUND_ALLOWED_PORTS` in the port-rule tests.

## Notes
- Literal IPs never reach DNS. Only hostnames go through the mocked resolvers.
- Cleanup matters: the exemption and port-rule groups clear exempt origins and reset `NODE_OUTBOUND_ALLOWED_PORTS` in `afterEach`. The credentials test clears the origins inline instead.
- The exemption lifts only the address check. Credentials, port and DNS-resolution failures are still enforced on exempt origins.
- The pending-DNS abort test waits one `setImmediate` before aborting. Aborting immediately would take the already-aborted branch instead of the listener path.
