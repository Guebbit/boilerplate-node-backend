---
source: shared/cases/log-redaction.cases.yaml
generated_at: 2026-12-14T10:18:37.839362+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/log-redaction.cases.yaml

## Purpose
A shared, language-neutral table of test cases that pins what a log line or trace span must hide. Both the Node backend (BEnode) and its PHP twin run these cases against their own loggers, so the two implementations stay behaviourally identical. Each `redact` case is paired with a `keep` case that bounds it.

## Key elements
The file has a header comment defining the case kinds, followed by a single `cases:` list. Each entry has `name`, `kind`, an input (`key` or `input`), and `expect`.

- **kind `key`**: asks whether the value under a given key name is replaced (`expect: redact`) or left (`expect: keep`).
  - Redacted: `password`, `newPassword`, `x-api-key`, `Antibot-Challenge-Token`, `__Host-session`, `webhookSecret`, `x-hub-signature`, bare `key`, and `email`.
  - Kept: `idempotencyKey`, `statusCode`, bare `code`, `linkCount`, and `to`.
  - camelCase, snake_case and kebab-case spellings are treated as the same key.
- **kind `message`**: free text where address-shaped content becomes a pseudonym. `{hash:X}` in `expect` stands for the keyed digest of X, the same digest the `email` field gets.
  - X is lowercased and has no port.
  - Covered: emails (plus tags, Unicode local part and domain, trailing full stop, subdomains), IPv4 (port kept), and IPv6 (compressed, full, loopback, IPv4-mapped, lowercased).
  - Negative cases are left unchanged: `@types/node`, a retina image suffix (`@2x.png`), clock times, ObjectIds, `999.1.1.1`, `1.2.3.4.5`, `Cache::get`, an existing `hmac:` digest, and plain text.
- **kind `traceUrl`**: a request target as a span would record it. `expect` is what a span may carry.
  - Listed secrets, and parameters named in `sensitiveFields` or containing a `sensitiveKeyFragments` entry, become `REDACTED`. Examples: `code`, `state`, `access_token`, `token`, `api_key`, `x-api-key`, and `email`.
  - An email or IP in any other parameter becomes its `{hash:X}` digest.
  - Cases cover a credential as a parameter value, a parameter name, or a path segment.
- **Credential shapes** (in `message` and `traceUrl`):
  - An API key is `sk_` + 8 characters + `_` + 43 or more of `[A-Za-z0-9_-]`.
  - A session id is `ses_` + 43 or more of those characters.
  - The secret part becomes `[REDACTED]` in messages and `REDACTED` in URLs. The prefix stays.
  - Shorter lookalikes are left alone: a 42-character secret, a bare `sk_a1b2c3d4`, `sk_test_abc123`, and `addresses_<uuid>`.

## Relationships
- `shared/rules/log-redaction.yaml` is the rule set that the cases exercise. The header refers to its configuration names (`sensitiveFields`, `sensitiveKeyFragments`). The mask itself is code in each backend, and these rows pin it.
- `shared/cases/money.cases.yaml` sits in the same `shared/cases/` directory. It follows the same cross-backend case-file pattern, but this file shows no direct interaction with it.

## Notes
- `{hash:X}` is a placeholder. The test runner must substitute the keyed digest of X, with X given as it is hashed (lowercased, without the port).
- The marker differs by kind: `[REDACTED]` in messages, bare `REDACTED` in `traceUrl`. This follows the OTel `url.query` convention.
- Credential-shape matching has no word boundary, so a shape glued to other text is still hidden.
