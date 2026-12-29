---
source: shared/cases/log-redaction.cases.yaml
source_sha256: 8da6cfad93878fcbb3b8287dec917b737a5a27c57952975b2139c7b938770993
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T05:57:31.733588+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/log-redaction.cases.yaml

## Purpose
A shared, language-neutral table of test cases that pins down what a log line hides. The header says it is run by BEnode and by the PHP twin against their own loggers, so both backends must redact identically. Each `redact` case is paired with a `keep` case that bounds it, which stops redaction from over-reaching. The mask itself is code in each backend. These rows only pin its behavior.

## Key elements
The file has one top-level `cases:` list. Each entry has a `name`, a `kind`, and an `expect`. Which other fields it has depends on the kind.

- **`kind: key`** has a `key` field. `expect` is `redact` or `keep`, meaning whether the value under that key is replaced.
  - Redacted: `password`, `newPassword`, `x-api-key`, `Antibot-Challenge-Token`, `__Host-session`, `webhookSecret`, `x-hub-signature`, the bare `key`, and `email`, which is pseudonymised.
  - Kept: `idempotencyKey`, `statusCode`, `code`, `linkCount`, and `to`.
- **`kind: message`** has `input` and `expect` strings. Address-shaped text becomes a pseudonym written `{hash:X}`.
  - `{hash:X}` stands for the keyed digest of X, the same digest the `email` field gets.
  - X is the address as hashed: lowercased and without the port.
  - The cases cover emails (plus tags, Unicode local parts and domains, subdomains, a trailing full stop), IPv4, and IPv6 (compressed, full, loopback, IPv4-mapped).
  - Negative cases that must stay unchanged include `@types/node`, `logo@2x.png`, `12:30:45`, an ObjectId, `999.1.1.1`, `1.2.3.4.5`, `Cache::get`, and `hmac:0123456789ab`.
- **`kind: traceUrl`** has `input`, a request target as a span would record it. `expect` is the target a span may carry.
  - A listed secret's value becomes `REDACTED`. So does the value of a parameter whose name is in `sensitiveFields` or holds a `sensitiveKeyFragments` entry. Examples are `code`, `state`, `token`, `access_token`, `api_key`, and kebab-case names like `x-api-key`.
  - An email or IP address in any other parameter becomes its `{hash:X}` digest.
  - A URL-encoded email in a listed parameter such as `email` is `REDACTED`.
- **Credential shapes** are hidden in both `message` and `traceUrl`, wherever they appear.
  - `sk_` or `pat_`, then 8 characters, then `_`, then 43 or more of `[A-Za-z0-9_-]`. This is an API key or a personal token.
  - `ses_` plus 43 or more of those characters. This is a session id.
  - The prefix stays readable and the secret part becomes the marker: `[REDACTED]` in a message, `REDACTED` in a traceUrl.
  - Cases cover two credentials in one message, a key used as a parameter name, and a key used as a parameter name with `=1` after it.

## Relationships
No graph neighbors. The file is plain data. The header says the BEnode and PHP-twin logger test suites consume it, but the consuming code is not visible here.

## Notes
- The header comment defines the semantics of each kind. Read it before adding cases.
- The matcher has no word boundary, so a credential shape glued to other text is still hidden. Shorter text is left alone, as the near-miss cases show: a secret one character short, a bare public name like `sk_a1b2c3d4`, a provider's short key like `sk_test_abc123`, and `addresses_<uuid>`.
- The two markers differ by context. Messages use `[REDACTED]` and traceUrls use `REDACTED`, which matches the OTel `url.query` marker.
- Addresses are lowercased before hashing, so the digest matches the stored `email` field. A trailing full stop is not part of the address. An IPv4 port is kept outside the hash.
