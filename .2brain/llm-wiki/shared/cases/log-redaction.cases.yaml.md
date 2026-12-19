---
source: shared/cases/log-redaction.cases.yaml
source_sha256: b4ab6c8ba35054a9cf4af6720a16ca3de847bc51b73a487fae7e9f03ff8d2097
context_sha256: 893c4a9eb9b868602e1926dbe2667a71ab1757fefc2fec6178b1d36409977e9b
generated_at: 2026-12-19T04:35:13.417709+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/log-redaction.cases.yaml

## Purpose
A shared, language-neutral table of test cases that pins what a log line or trace span may reveal. The header comment says it is run by BEnode and by the PHP twin against their own loggers. Both backends must produce the same output. The redaction mask itself is code in each backend, and these rows are what pins it. Each `redact` case sits next to a `keep` case that bounds it.

## Key elements
The file has a single top-level `cases:` list. Each entry has a `name` and a `kind`, plus fields that depend on the kind.

- **`kind: key`** has `key` and `expect: redact | keep`. It asks whether the value under that key is replaced.
  - Redacted: `password`, `newPassword`, `x-api-key`, `Antibot-Challenge-Token`, `__Host-session`, `webhookSecret`, `x-hub-signature`, the bare `key`, and `email`.
  - Kept: `idempotencyKey`, `statusCode`, `code`, `linkCount`, and `to`.
  - camelCase, snake_case and kebab-case spellings are treated as the same key.
- **`kind: message`** has `input` and `expect`. Address-shaped text in a message becomes a pseudonym.
  - `{hash:X}` in `expect` stands for the keyed digest of X. This is the same digest the `email` field gets. X is the address as hashed: lowercased and without the port.
  - Emails, including plus tags and Unicode local parts or domains, are replaced. A trailing full stop is not part of the address.
  - IPv4 addresses are replaced and keep their port. IPv6 addresses are replaced too: compressed, full, loopback, and IPv4-mapped.
  - Look-alikes are kept: an npm scope such as `@types/node`, a retina image suffix (an `@2x` name ending in `.png`), clock times, ObjectIds, `999.1.1.1`, `1.2.3.4.5`, `Cache::get`, and an existing `hmac:…` digest.
- **`kind: traceUrl`** has `input`, a request target as a span would record it, and `expect`, the target a span may carry.
  - A listed secret's value becomes `REDACTED`. So does the value of a parameter whose name is in `sensitiveFields` or contains a `sensitiveKeyFragments` entry. Examples are `email`, `code`, `state`, `access_token`, `token` and `x-api-key`.
  - An email or IP address in the value of any other parameter becomes its digest.
- **Credential shapes** are hidden in `message` and `traceUrl`, wherever they appear.
  - An API key is `sk_` + 8 characters + `_` + 43 or more characters from `[A-Za-z0-9_-]`. A session id is `ses_` + 43 or more of them.
  - The prefix stays and the secret part becomes `[REDACTED]` in messages and `REDACTED` in traceUrls.
  - Shorter text is left alone. Cases cover a secret one character short, a bare `sk_a1b2c3d4`, `sk_test_abc123`, and `addresses_<uuid>`.
  - Covered positions are a path, a parameter name, a parameter name with `=1` after it, and a value under an unlisted parameter.

## Relationships
- `shared/cases/crypto.cases.yaml` is a sibling case file in the same shared directory. The `{hash:X}` placeholder refers to a keyed digest, and the header says it is the same digest the `email` field gets. This file does not show how that digest is computed.

## Notes
- The `{hash:X}` placeholder is not literal output. Each backend's test runner must expand it using its own keyed digest.
- A shape glued to other text is still hidden, because there is no word boundary.
- The `message` kind keeps the port outside the hash, so `203.0.113.7:443` becomes `{hash:203.0.113.7}:443`.
- The `traceUrl` kind uses `REDACTED` with no brackets, matching the OTel `url.query` marker. The `message` kind uses `[REDACTED]`.
