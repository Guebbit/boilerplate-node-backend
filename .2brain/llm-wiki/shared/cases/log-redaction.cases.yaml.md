---
source: shared/cases/log-redaction.cases.yaml
source_sha256: 8da6cfad93878fcbb3b8287dec917b737a5a27c57952975b2139c7b938770993
context_sha256: 4482691cabbb4c6016ae9f3cbea7e94da6ccfdf0a6e0bcbd83e9fd65248b488d
generated_at: 2026-12-24T23:24:35.885940+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/log-redaction.cases.yaml

## Purpose
A shared, language-neutral table of test cases that pin down what a log line or trace span hides. It is run by BEnode and by the PHP twin against their own loggers, so both backends redact identically. The masking code lives in each backend. These rows are what pins its behavior. Each `redact` case sits next to a `keep` case that bounds it.

## Key elements
The file has a header comment that defines the case kinds, followed by a `cases:` list. Each case has a `name`, a `kind` and an `expect`.

- **kind `key`** has a `key` field. `expect` is `redact` (the value under that key is replaced) or `keep` (the value is left alone).
  - Redacted: `password`, `newPassword`, `x-api-key`, `Antibot-Challenge-Token`, `__Host-session`, `webhookSecret`, `x-hub-signature`, the bare `key`, and `email`.
  - Kept: `idempotencyKey`, `statusCode`, `code`, `linkCount` and `to`.
  - Matching treats camelCase, snake_case and kebab-case as the same key. Compound keys are caught by sensitive fragments.
- **kind `message`** has an `input` and an `expect`. Email addresses and IPv4/IPv6 addresses in the text become a pseudonym written as `{hash:X}`.
  - `X` is the address as hashed: lowercased and without the port.
  - Hashed: plus-tagged and Unicode addresses, subdomain addresses, IPv4 with its port kept, and compressed, full, loopback and IPv4-mapped IPv6.
  - Left alone: `@types/node`, a retina image suffix such as `logo@2x.png` in a log line, clock times, ObjectIds, `999.1.1.1`, `1.2.3.4.5`, `Cache::get`, and an existing `hmac:` digest.
  - A trailing full stop is not part of the address.
- **kind `traceUrl`** has an `input` request target and an `expect` target that a span may carry.
  - A listed secret, or a parameter named in `sensitiveFields` or containing a `sensitiveKeyFragments` entry, gets the value `REDACTED`. Examples are `email`, `code`, `state`, `access_token`, `token` and `x-api-key`.
  - An email or IP in any other parameter becomes `{hash:X}`.
  - Queries with no secret are unchanged.
- **Credential shapes** are hidden in both `message` and `traceUrl`, wherever they sit. The shapes are `sk_` or `pat_` + 8 characters + `_` + 43 or more of `[A-Za-z0-9_-]`, and `ses_` + 43 or more of them.
  - The secret part becomes `[REDACTED]` in a message and `REDACTED` in a traceUrl. The prefix is kept.
  - Cases cover a shape under a sensitive parameter name, under an unlisted parameter, and as the parameter name itself.
  - Cases also cover several credentials in one message.
  - Negative cases are a secret one character short, a public name alone, `sk_test_abc123`, and `addresses_<uuid>`.

## Relationships
The neighbor files are `shared/contracts/openapi.root.yaml` and `shared/rules/cookies.generated.yaml`. Nothing in this file's visible content references either of them directly. Its `key` cases name the session cookie `__Host-session` and the `Antibot-Challenge-Token` header, which suggests overlap with the cookie rules. The file itself does not state a link. The consumers are the BEnode and PHP loggers, which run these cases against their own implementations.

## Notes
- Credential matching has no word boundary, so a shape glued to other text is still hidden. Text shorter than the shape is left alone.
- `{hash:X}` stands for the keyed digest of `X`. It is the same digest the `email` field gets, so a lowercased address in a message matches the stored email.
- The `[REDACTED]` marker (message) and the `REDACTED` marker (traceUrl, matching the OTel `url.query` marker) differ on purpose.
- `sensitiveFields` and `sensitiveKeyFragments` are named in the header but defined elsewhere, not in this file.
