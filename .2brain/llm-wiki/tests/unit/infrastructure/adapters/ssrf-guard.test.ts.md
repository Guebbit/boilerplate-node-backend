---
source: tests/unit/infrastructure/adapters/ssrf-guard.test.ts
source_sha256: fb30bdec157c784e687e1915346da3093bd2d374fa4131525fe3be581d5ac904
context_sha256: 58385d8ba705b0dab48541359badebe7c2340d86fb57b063afc851074eac1fc9
generated_at: 2026-12-14T13:44:17.190266+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/ssrf-guard.test.ts

## Purpose
Unit test table for `resolveSafeOutboundTarget`, the SSRF guard for outbound HTTPS requests. It covers address rules, the port rule, scheme and credential checks, IPv6 embedding forms, DNS name resolution, the origin exemption, and abort-signal handling. Literal IPs never reach DNS. Names go through a mocked resolver, so no case depends on a real network. The hostile-URL table lives in a separate fuzz test, `tests/fuzz/ssrf-guard.fuzz.test.ts`.

## Key elements
- **`jest.mock('node:dns/promises')`**: replaces `resolve4` and `resolve6` with `jest.fn()`.
- **`dns`**: typed handle `{ v4, v6 }` on the mocked resolvers. It is reset in a top-level `beforeEach`.
- **`mockDns(v4, v6?)`**: scripts the A and AAAA answers. An `Error` argument becomes a rejection. `v6` defaults to an `ENODATA` rejection.
- **Describe blocks** (all assert on the rejection's `reason` field):
  - **`::/96` block**: IPv4-compatible loopback and metadata addresses are rejected as `unsafe-address`.
  - **Port rule**:
    - 22, 6379 and 8443 are rejected as `unsafe-port`. The default port and 443 are allowed.
    - `NODE_OUTBOUND_ALLOWED_PORTS` (for example `'8443, 9443'`) allows only the listed ports.
    - An exempt origin is allowed on its own port only.
  - **Scheme and credentials**:
    - Unparseable URLs give `invalid-url`.
    - `http:` gives `insecure-scheme`, and DNS is never called.
    - Any userinfo gives `credentials-in-url`, even on an exempt origin.
  - **Embedding forms**: 6to4, NAT64 and Teredo literals are refused even when the embedded IPv4 is public. A public IPv4-mapped literal is allowed and resolves to `::ffff:5db8:d707`. A public IPv6 literal is pinned with its brackets stripped and family 6.
  - **Name resolution**:
    - A private AAAA answer next to a public A answer is refused.
    - A missing record family does not hide the other one.
    - With several public answers, one address is pinned. `target.lookup` returns it in the single and `all: true` shapes.
    - A malformed DNS answer fails closed as `unsafe-address`.
  - **Origin exemption**:
    - An exempt name resolves and is pinned to the private address DNS returned.
    - An exempt name that fails to resolve gives `dns-resolution-failed`.
    - Subdomain, suffix, prefix and trailing-dot variants are not exempt.
    - A neighbouring literal is not exempt.
    - Matching ignores hostname case.
    - A bracketed IPv6 literal origin works.
  - **Abort signal**:
    - An already-aborted signal rejects with the abort reason.
    - A non-Error reason is wrapped in an `Error` carrying its text.
    - A signal that fires while DNS is pending rejects with the abort reason.

## Relationships
- **`src/infrastructure/adapters/ssrf-guard.ts`**: the unit under test. `resolveSafeOutboundTarget(url, signal?)` returns a target with `hostname`, `resolvedAddress` and a pinned `lookup`.
- **`src/infrastructure/adapters/ssrf-exemptions.ts`**: `registerSsrfExemptOrigin` and `clearSsrfExemptOrigins` set up and tear down exempt origins.
- **`tests/support/environment.ts`**: `setEnvironment` is imported as `@tests/environment`. It sets or clears `NODE_OUTBOUND_ALLOWED_PORTS`.

## Notes
- Suites that register exemptions or set the environment clean up in `afterEach`. One credentials test calls `clearSsrfExemptOrigins()` inline at its end instead.
- The pending-DNS abort test waits one `setImmediate` before aborting. Aborting immediately would take the already-aborted branch and skip the listener path.
