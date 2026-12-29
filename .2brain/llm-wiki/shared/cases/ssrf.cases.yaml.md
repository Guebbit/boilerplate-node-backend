---
source: shared/cases/ssrf.cases.yaml
source_sha256: 3c7d74881e7e379d4855565a039196e48baaa26187c3f458b483669cea460b3a
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T05:57:46.361892+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/ssrf.cases.yaml

## Purpose
A data-only table of test cases for the outbound-call (SSRF) guard. It defines what an outbound call may reach: https only, port 443 unless the operator allows more. The address rule is an allowlist. Only ordinary public unicast space is allowed, so special-purpose ranges are refused without being listed. All cases use literal IPs, so none needs DNS.

## Key elements
- `cases:` is a list of flow-style entries. Each has `name`, `kind`, and `expect`.
- `kind: address` cases carry an `address`, one resolved or literal IP. `expect` is `allowed` or `refused`.
- `kind: url` cases carry a whole `url`. `expect` is `allowed` or one of these refusal reasons: `invalid-url`, `insecure-scheme`, `credentials-in-url`, `unsafe-port`, `unsafe-address`.
- Address coverage:
  - Allowed: public IPv4 and IPv6, `172.32.0.1` (just past 172.16/12), and an IPv4-mapped public address.
  - Refused IPv4: loopback (including the wider 127/8 block), unspecified, 10/8, 172.16/12 (including its last address), 192.168/16, link-local (including the cloud metadata address 169.254.169.254), CGNAT 100.64/10, multicast, broadcast, documentation, benchmarking, and class E.
  - Refused IPv6: loopback, unspecified, link-local, unique-local (fc00 and fd00), multicast, site-local fec0, documentation 2001:db8, IPv4-mapped private or loopback, IPv4-compatible, NAT64, 6to4, and Teredo.
- URL coverage:
  - Allowed: https URLs with a public IPv4 or IPv6 literal, and an explicit port 443.
  - Refused by scheme: `http` and `ftp` give `insecure-scheme`.
  - Refused by credentials: `user:pass@` and `user@` give `credentials-in-url`.
  - Refused as unparseable: non-URL text gives `invalid-url`.
  - Refused by port: `:22` gives `unsafe-port`.
  - Refused by address: private and `[::1]` literals give `unsafe-address`.
- Host-obfuscation cases:
  - Decimal, hex, octal, and short-form (`127.1`) loopback spellings are judged as 127.0.0.1.
  - Percent-encoded dots and digits are decoded once. A loopback is refused as unsafe, and a public host is allowed.
  - Full-width digits are normalised. A public host is allowed and a loopback host is refused.

## Relationships
No graph neighbors. The file is standalone data and imports nothing. The header comment describes the expected outcomes but names no consumer.

## Notes
- An IPv4-mapped IPv6 address is judged as the IPv4 address it wraps.
- Alternate IPv4 spellings are normalised per the WHATWG URL standard before the address check.
- Percent-decoding happens once. A double-encoded dot (`%252E`) and an encoded slash after the host (`%2F`) both give `invalid-url`.
- A full-width at-sign (`＠`) in the host is not treated as a credentials separator. The case expects `invalid-url`, not `credentials-in-url`.
- Order of precedence among refusal reasons is not stated in the file. Each URL case triggers a single reason.
