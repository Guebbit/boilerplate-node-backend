---
source: shared/cases/log-redaction.cases.yaml
generated_at: 2026-12-14T07:29:01.053813+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/log-redaction.cases.yaml

## Purpose

A shared, language-neutral table of test cases that pins what a log line or trace span must hide. It is run by both BEnode and its PHP twin against their own loggers, so the two backends stay in agreement. Each `redact` case is paired with a `keep` case that bounds it, so the rules can't over-redact unnoticed. The masking itself is code in each backend, and these rows are what define it.

## Key elements

The file has a header comment and a top-level `cases:` list. Each case has `name`, `kind`, an input (`key` or `input`), and `expect`. There are three kinds:

- **`key`**: checks whether the value under a field or header name is replaced (`expect: redact`) or left alone (`expect: keep`).
  - Redacted: `password`, `newPassword`, `x-api-key`, `Antibot-Challenge-Token`, `__Host-session`, `webhookSecret`, `x-hub-signature`, the bare `key`, and `email`.
  - Kept: `idempotencyKey`, `statusCode`, bare `code`, `linkCount`, and `to`.
  - Case styles (camelCase, snake_case, kebab-case) are treated as the same key. Compound keys are caught by fragment.
- **`message`**: address-shaped text in a free-form message becomes a pseudonym.
  - `{hash:X}` in `expect` stands for the keyed digest of X. This is the same digest the `email` field gets.
  - X is the address as hashed: lowercased and without the port.
  - Covered inputs:
    - Emails: plus tags, Unicode local parts and domains, subdomains, a trailing full stop excluded.
    - IPv4 and IPv6: compressed, full, loopback, IPv4-mapped. The port is kept outside the hash.
  - Not addresses, so left unchanged: `@types/node`, a retina image suffix (`@2x.png`), `12:30:45`, ObjectIds, `999.1.1.1`, `1.2.3.4.5`, `Cache::get`, and an existing `hmac:…` digest.
- **`traceUrl`**: a request target as a span would record it. `expect` is the target a span may carry.
  - A listed secret's value becomes `REDACTED`. This marker has no brackets and is the OTel `url.query` marker.
  - The same applies to a parameter whose name is in `sensitiveFields` or contains a `sensitiveKeyFragments` entry (for example `code`, `state`, `token`, `access_token`, `x-api-key`).
  - An email or IP address in any other parameter's value becomes its `{hash:X}` digest.
  - A query with no secret is unchanged.

**Credential shapes** are hidden in `message` and `traceUrl` wherever they appear (path, parameter name, value, or sentence):

- An API key is `sk_` + 8 characters + `_` + 43 or more of `[A-Za-z0-9_-]`.
- A session id is `ses_` + 43 or more of the same characters.
- The secret part becomes `[REDACTED]` in a message and `REDACTED` in a traceUrl. The prefix, which is the key's public name, stays readable.

## Relationships

`shared/cases/crypto.cases.yaml` is a sibling case file in the same shared folder. Both are cross-backend case tables. Nothing in this file's content references it directly. Its `{hash:X}` placeholder refers to the keyed digest the backends compute, which the neighboring crypto cases presumably cover.

## Notes

- A shape glued to other text is still hidden, because there is no word boundary.
- Anything shorter than the minimum length is left alone. This covers a secret one character short, a bare public name like `sk_a1b2c3d4`, a provider's short key like `sk_test_abc123`, and `addresses_<uuid>`, which merely ends in `ses_`.
- The same address always gives the same digest, so log lines can be correlated. Case is normalised first, so an uppercase address matches the stored email.
- `message` and `traceUrl` use different markers, `[REDACTED]` and `REDACTED`. Don't mix them up when adding cases.
