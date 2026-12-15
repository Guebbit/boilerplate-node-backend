---
source: shared/cases/ssrf.cases.yaml
source_sha256: 3c7d74881e7e379d4855565a039196e48baaa26187c3f458b483669cea460b3a
context_sha256: 5f8dd0e1b5d4323bef1adf590601f0b0c9b496d8265ee477649c54e551800de9
generated_at: 2026-12-14T10:19:30.216695+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/ssrf.cases.yaml

## Purpose
A shared, data-only test-case table for the outbound-call (SSRF) policy: what an outbound call may reach. The policy is https only, port 443 unless the operator allows more. The address rule is an allowlist: only ordinary public unicast space is allowed, so special-purpose ranges are refused without being listed individually. All cases use literal IPs, so none needs DNS.

## Key elements
A top-level `cases:` list. Each entry has `name`, `kind`, and `expect`:

- **`kind: address`** (field `address`): one resolved or literal address. `expect` is `allowed` or `refused`.
  - Allowed: public IPv4 (93.184.216.34, 8.8.8.8), public IPv6, an IPv4-mapped public address, and 172.32.0.1 (just past 172.16/12).
  - Refused:
    - IPv4: loopback (including 127.255.255.254), unspecified, 10/8, 172.16/12 (including its last address), 192.168/16, link-local (169.254.169.254, the cloud metadata address), CGNAT, multicast, broadcast, documentation, benchmarking, and class E.
    - IPv6: loopback, unspecified, link-local, unique-local (fc00 and fd00), multicast, site-local (fec0), and documentation.
    - IPv6 transition forms: IPv4-compatible, NAT64, 6to4, and Teredo.
    - IPv4-mapped IPv6 addresses are judged as the IPv4 address they wrap.
- **`kind: url`** (field `url`): a whole URL. `expect` is `allowed` or one refusal reason:
  - `invalid-url`
  - `insecure-scheme`
  - `credentials-in-url`
  - `unsafe-port`
  - `unsafe-address`
- URL cases cover:
  - http and ftp schemes, a username alone, and user:pass credentials.
  - Non-URL text and port 22.
  - Private and IPv6 loopback literals.
  - Alternate IPv4 spellings of loopback: decimal, hex, octal, short form.
  - Percent-encoded and full-width host characters.

## Relationships
`shared/cases/security-headers.cases.yaml` is a sibling case file. Both are language-neutral, declarative case tables in `shared/cases/`. The visible content shows no direct reference between them and does not name the code that consumes this file.

## Notes
- Hosts are normalised before judging, following the WHATWG URL standard. Alternate IPv4 spellings are judged as the dotted address they really are.
- Percent-encoding is decoded once only. `127%2E0%2E0%2E1` is decoded and refused as `unsafe-address`, while a double-encoded `127%252E0%252E0%252E1` is `invalid-url`. An encoded slash after the host (`169.254.169.254%2F`) is also `invalid-url`.
- Full-width digits are normalised, so `９３.１８４.２１６.３４` is allowed and `１２７.0.0.1` is `unsafe-address`. A full-width `＠` is not treated as credentials and gives `invalid-url`.
- Boundary cases sit on both sides of 172.16/12, so range edges are tested.
- Flow-style `{ ... }` entries are formatted over multiple lines when long. IPv6 addresses are quoted strings.
