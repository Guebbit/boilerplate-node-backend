---
source: shared/cases/ssrf.cases.yaml
source_sha256: 3c7d74881e7e379d4855565a039196e48baaa26187c3f458b483669cea460b3a
context_sha256: 5f8dd0e1b5d4323bef1adf590601f0b0c9b496d8265ee477649c54e551800de9
generated_at: 2026-12-14T07:29:48.174146+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/ssrf.cases.yaml

## Purpose
A declarative table of test cases for an outbound-call SSRF guard. The policy being specified is: https only, port 443 unless the operator allows more, and only ordinary public unicast addresses allowed. The address rule is an allowlist, so special-purpose ranges are refused without being listed individually. All cases use literal IPs, so none needs DNS.

## Key elements
The file has a single top-level `cases:` list. Each entry has a `name`, a `kind` and an `expect` value.

- **`kind: address`** has an `address` field (one resolved or literal IP). `expect` is `allowed` or `refused`. An IPv4-mapped IPv6 address is judged as the IPv4 address it wraps.
- **`kind: url`** has a `url` field (a whole URL). `expect` is `allowed` or one of the refusal reasons: `invalid-url`, `insecure-scheme`, `credentials-in-url`, `unsafe-port`, `unsafe-address`.

Coverage groups:
- **Allowed addresses:** public IPv4 and IPv6, an IPv4-mapped public address, and `172.32.0.1` just past the private 172.16/12 block.
- **Refused IPv4:** loopback (including the wider 127/8 block), unspecified, 10/8, 172.16/12 (including its last address), 192.168/16, link-local and the cloud metadata address 169.254.169.254, CGNAT, multicast, broadcast, documentation, benchmarking, and class E.
- **Refused IPv6:** loopback, unspecified, link-local, unique-local (fc00 and fd00), multicast, site-local, documentation, IPv4-mapped loopback and private, IPv4-compatible, NAT64, 6to4, and Teredo.
- **URL scheme, credentials, port:** plain http and ftp refused as `insecure-scheme`; user:pass and user-only refused as `credentials-in-url`; non-URL text refused as `invalid-url`; port 22 refused as `unsafe-port`; an explicit 443 allowed.
- **URL address:** a private IPv4 literal and the `[::1]` IPv6 literal are refused as `unsafe-address`; a public IPv6 literal is allowed.
- **Host normalisation:** decimal, hex, octal and short-form (`127.1`) loopback are judged as 127.0.0.1. A percent-encoded dot or digit is decoded once (loopback is refused, a public host is allowed). A double-encoded dot and an encoded slash after the host are `invalid-url`. Full-width digits are normalised (a public host is allowed, a loopback host is refused). A full-width `＠` is not treated as credentials and gives `invalid-url`.

## Relationships
The neighbor `shared/cases/security-headers.cases.yaml` is a sibling case file in the same `shared/cases/` directory. Nothing in this file references it. The file contains no code or imports, so the code that loads and runs these cases is not visible here.

## Notes
- Hosts in the URL cases are IP literals, so none needs a DNS lookup.
- The header comment says alternate IPv4 spellings are normalised per the WHATWG URL standard before the address is judged.
- Percent-decoding is applied once only; the double-encoded case is expected to be `invalid-url`, not `unsafe-address`.
- Refusal reasons are specific to the `url` kind. `address` cases only distinguish `allowed` from `refused`.
