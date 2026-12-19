---
source: shared/cases/log-redaction.cases.yaml
source_sha256: b4ab6c8ba35054a9cf4af6720a16ca3de847bc51b73a487fae7e9f03ff8d2097
context_sha256: 9b42fd4f2e7dce397b40fbb85587f27b550ad84c9264eb14a0e69eb51c7bd425
generated_at: 2026-12-19T06:09:34.742590+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/log-redaction.cases.yaml

## Purpose
A shared, language-neutral table of test cases that pins what a log line hides. It is run by BEnode and by the PHP twin against their own loggers, so both backends redact the same way. Each `redact` case sits next to a `keep` case that bounds it.

## Key elements
The file has a header comment that defines the format, followed by a top-level `cases:` list. Each case has a `name`, a `kind`, and an `expect`. The kinds are:
- **`key`**: has a `key` field. `expect` is `redact` or `keep`, which says whether the value under that key is replaced. Examples:
  - Redacted: `password`, `newPassword`, `x-api-key`, `Antibot-Challenge-Token`, `__Host-session`, `webhookSecret`, `x-hub-signature`, the bare `key`, and `email`.
  - Kept: `idempotencyKey`, `statusCode`, `code`, `linkCount`, and `to`.
- **`message`**: has an `input` and an expected output string.
  - Email addresses and IPv4/IPv6 addresses become pseudonyms written as `{hash:X}`. `X` is the address as hashed: lowercased and without the port. `{hash:X}` stands for the same keyed digest that the `email` field gets.
  - Covered cases include multiple addresses, plus tags, Unicode local parts and domains, trailing full stops, subdomains, ports kept after an IPv4 address, compressed, full and IPv4-mapped IPv6, and the `::1` loopback.
  - Negative cases are left unchanged: `@types/node`, a retina image suffix (`@2x`), clock times, ObjectIds, `999.1.1.1`, `1.2.3.4.5`, `Cache::get`, and an existing `hmac:` digest.
  - Credential shapes are masked as `[REDACTED]`.
- **`traceUrl`**: has an `input` request target, and `expect` is the target a span may carry.
  - Listed secrets and parameters matching `sensitiveFields` or `sensitiveKeyFragments` get the value `REDACTED`. There are no brackets, which matches the OTel `url.query` marker.
  - An email or IP in the value of any other parameter becomes `{hash:X}`.
  - Cases include OAuth `code` and `state`, `access_token`, kebab-case names, and keys in the path, in a parameter name, or in a value.
- **Credential shapes**: these are hidden in both `message` and `traceUrl`, wherever they sit.
  - An API key is `sk_` + 8 characters + `_` + 43 or more characters from `[A-Za-z0-9_-]`.
  - A session id is `ses_` + 43 or more of those characters.
  - The prefix stays readable and the secret part becomes the marker.
  - There is no word boundary, so a shape glued to other text is still hidden.
  - Shorter text is left alone, for example `sk_test_abc123`, a 42-character secret, or a bare `sk_a1b2c3d4`.

## Relationships
- `shared/rules/log-redaction.yaml` is the rules file these cases exercise. The header refers to `sensitiveFields` and `sensitiveKeyFragments`, which match the rule names that decide which keys and parameters are sensitive. The cases check the behavior those rules produce.
- `shared/cases/money.cases.yaml` is a sibling case file in the same directory. It appears to follow the same shared-cases pattern, but this file has no direct dependency on it.

## Notes
- The mask itself is code in each backend. These rows are what pin it, and the file does not define the algorithm.
- `message` uses `[REDACTED]` while `traceUrl` uses `REDACTED`. Don't confuse the two markers.
- Address hashing lowercases the address and drops the port first, so `Ada@Example.COM` matches the stored email.
- The `keep` cases are deliberate guards against over-matching. Examples are `idempotencyKey` against the bare `key`, and `linkCount` against `linkurl`.
