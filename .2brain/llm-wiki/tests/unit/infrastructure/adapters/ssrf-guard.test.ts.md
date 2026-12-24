---
source: tests/unit/infrastructure/adapters/ssrf-guard.test.ts
source_sha256: 8470ecfc585a6baf5bb10386fd303af57bcff7985f3bc780f30ef4c371dfb1fb
context_sha256: 58385d8ba705b0dab48541359badebe7c2340d86fb57b063afc851074eac1fc9
generated_at: 2026-12-24T23:40:44.442908+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/ssrf-guard.test.ts

## Purpose
Unit test table for `resolveSafeOutboundTarget`, the SSRF guard for outbound HTTPS requests. It covers address and port rules, URL scheme and credential checks, DNS-name resolution and pinning, the origin exemption, and abort-signal handling. DNS is mocked so no case depends on a real resolver. The hostile-URL table is in a separate fuzz test (`tests/fuzz/ssrf-guard.fuzz.test.ts`).

## Key elements
- **`jest.mock('node:dns/promises')`** replaces `resolve4` and `resolve6` with `jest.fn()`.
- **`dns`** holds the typed mocked resolvers as `dns.v4` and `dns.v6`.
- **`mockDns(v4, v6?)`** scripts the A and AAAA answers. An `Error` argument becomes a rejection. The AAAA answer defaults to an `ENODATA` rejection.
- **`beforeEach`** resets both mocks.
- **Describe blocks**, all asserting on `reason` codes or the resolved target:
  - **Deprecated `::/96` block:** loopback and metadata addresses inside it give `unsafe-address`.
  - **Port rule:**
    - Ports 22, 6379 and 8443 give `unsafe-port`.
    - Default and 443 are allowed.
    - `NODE_OUTBOUND_ALLOWED_PORTS` (for example `'8443, 9443'`) allows only the listed ports.
    - An exempt origin is allowed on its own port only.
  - **Scheme and credentials:**
    - Unparseable URLs give `invalid-url`.
    - `http:` gives `insecure-scheme`, and DNS is never called.
    - Any userinfo gives `credentials-in-url`, even on an exempt origin.
  - **Embedding forms and IPv4-mapped literals:**
    - Teredo addresses are refused.
    - A public IPv4-mapped literal is judged by the IPv4 inside it and allowed. Its `resolvedAddress` is `::ffff:5db8:d707`.
    - A public IPv6 literal is pinned with brackets stripped, and `lookup` returns family 6.
  - **Name resolution:**
    - A private v6 answer next to a public v4 answer is refused.
    - A missing record family does not hide the other one.
    - With several public answers, every `lookup` shape (single and `all: true`) returns the one pinned `resolvedAddress`.
    - A malformed DNS answer fails closed as `unsafe-address`.
  - **Origin exemption:**
    - An exempt name resolves and is pinned to its private address.
    - An exempt name that does not resolve gives `dns-resolution-failed`.
    - A subdomain, suffix, prefix, trailing-dot FQDN or neighbouring literal is not exempt.
    - Matching ignores hostname case.
    - A bracketed IPv6 literal origin works.
  - **Abort signal:**
    - An already-aborted signal rejects with the abort reason.
    - A non-Error reason is wrapped in an `Error` carrying its text.
    - A signal that fires while DNS is pending rejects with the reason. The rest of that case is not visible here.

## Relationships
- **`src/infrastructure/adapters/ssrf-guard.ts`** is the module under test. The tests call `resolveSafeOutboundTarget(url, signal?)` and inspect the returned `hostname`, `resolvedAddress` and `lookup`, or the rejection's `reason`.
- **`src/infrastructure/adapters/ssrf-exemptions.ts`** supplies `registerSsrfExemptOrigin` and `clearSsrfExemptOrigins`. Tests use them to set up and tear down the exemption list.
- **`tests/support/environment.ts`** provides `setEnvironment`, which the tests use to set or clear `NODE_OUTBOUND_ALLOWED_PORTS`. The import path is `@tests/environment`.

## Notes
- Literal IP URLs never reach DNS, and name URLs go through the mocked resolvers.
- Cases that register exemptions or set the port variable clear them in `afterEach`, so state does not leak between tests. The credentials-on-exempt-origin case clears inline at the end of the test instead.
- The abort test waits one `setImmediate` before aborting. Aborting immediately would take the already-aborted branch and never reach the listener under test.
