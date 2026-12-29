---
source: shared/cases/log-redaction.cases.yaml
source_sha256: 8da6cfad93878fcbb3b8287dec917b737a5a27c57952975b2139c7b938770993
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T05:10:36.344150+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/log-redaction.cases.yaml

## Purpose
A shared, language-neutral test-case table that pins down what a log line hides. The header says it is run by BEnode and by the PHP twin against their own loggers, so both backends redact identically. The masking logic lives in code in each backend; these rows are what pins its behavior. Every `redact` case sits next to a `keep` case that bounds it.

## Key elements
The top-level `cases:` list holds entries with `name`, `kind`, and kind-specific fields. There are three kinds:

- **`key`**: takes a `key` and an `expect` of `redact` or `keep`. It checks whether the value under that key is replaced.
  - Redacted: `password`, `newPassword`, `x-api-key`, `Antibot-Challenge-Token`, `__Host-session`, compound keys matched by a fragment (`webhookSecret`, `x-hub-signature`), the bare `key`, and `email` (which is pseudonymised).
  - Kept: `idempotencyKey`, `statusCode`, `code`, `linkCount`, `to`.
- **`message`**: takes an `input` and an `expect` string. Address-shaped text becomes a pseudonym written as `{hash:X}`, where X is the keyed digest of the address as hashed.
  - Covers emails, IPv4 and IPv6.
  - Also covers credential shapes, where the secret part becomes `[REDACTED]` and the prefix stays (e.g. `sk_a1b2c3d4_[REDACTED]`).
  - Includes negative cases that must stay unchanged, such as `@types/node`, `logo@2x.png`, `12:30:45`, ObjectIds, `999.1.1.1`, `1.2.3.4.5`, `Cache::get`, and an existing `hmac:…` digest.
- **`traceUrl`**: takes a request target as a span would record it. `expect` is what a span may carry.
  - A listed secret's value, or the value of a parameter whose name is in `sensitiveFields` or contains a `sensitiveKeyFragments` entry, becomes `REDACTED`. This covers `code`, `state`, `access_token`, `token`, `api_key` and `x-api-key`.
  - An email or IP in any other parameter becomes its `{hash:X}` digest.
  - A credential shape in a path, name or value is masked with `REDACTED` replacing the secret part and the prefix kept (e.g. `sk_a1b2c3d4_REDACTED`).

## Relationships
No graph neighbors. The file is a standalone data fixture, consumed by the test harnesses of the two backends (BEnode and the PHP twin) named in its header comment.

## Notes
- **Hashing normalization.** X in `{hash:X}` is lowercased and has its port removed. Uppercase emails and IPv6 addresses are lowercased before hashing, so they match the stored `email` field. A plus tag stays part of the address. Unicode local parts and domains count as addresses. A trailing sentence full stop is excluded from the address.
- **Ports.** In `message` cases the port stays outside the hash (`{hash:203.0.113.7}:443`).
- **Credential shape.**
  - `sk_` or `pat_`, then 8 characters, `_`, and 43 or more of `[A-Za-z0-9_-]`, is an API key or personal token.
  - `ses_` followed by 43 or more of the same characters is a session id.
  - The prefix stays readable and only the secret part is replaced.
  - There is no word boundary, so a shape glued to other text is still hidden.
  - Shorter text is left alone. The cases cover a secret one character short, a bare public name, `sk_test_abc123`, and `addresses_<uuid>`.
- **Different markers.** `[REDACTED]` (with brackets) is used in messages. `REDACTED` (without brackets, matching the OTel `url.query` marker) is used in `traceUrl`.
- **Name collisions.** Several cases guard against over-matching, for example `idempotencyKey` against the bare `key`, and `linkCount` against `linkurl`.
- **Spelling.** Camel case, snake case and kebab case are treated as the same key spelling.
