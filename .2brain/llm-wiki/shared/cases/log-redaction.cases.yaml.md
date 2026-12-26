---
source: shared/cases/log-redaction.cases.yaml
generated_at: 2026-12-24T23:36:36.433703+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/log-redaction.cases.yaml

## Purpose
A shared, language-neutral test-case table that pins what a log line hides. The BEnode backend and its PHP twin each run these cases against their own loggers, so both redact identically. Every `redact` case is paired with a `keep` case that bounds it, so redaction can't grow too broad.

## Key elements
The file has a header comment defining the rules, then a single `cases:` list. Each entry has `name`, `kind`, an input (`key` or `input`), and `expect`.

- **`kind: key`**: decides whether the value under a key name is replaced (`expect: redact`) or left alone (`expect: keep`). Examples:
  - Redacted: `password`, `newPassword`, `x-api-key`, `Antibot-Challenge-Token`, `__Host-session`, `webhookSecret`, `x-hub-signature`, the bare `key`, and `email`.
  - Kept: `idempotencyKey`, `statusCode`, `code`, `linkCount` and `to`.
- **`kind: message`**: address-shaped text in a message becomes a pseudonym. `{hash:X}` in `expect` stands for the keyed digest of X, the same digest the `email` field gets.
  - Covers emails, including plus tags, Unicode local parts and domains, subdomains, and a trailing full stop.
  - Covers IPv4 (the port is kept) and IPv6 (compressed, full, loopback, IPv4-mapped).
  - Negative cases that must stay untouched include `@types/node`, a retina image suffix (`@2x.png`), `12:30:45`, ObjectIds, `999.1.1.1`, `1.2.3.4.5`, `Cache::get` and an existing `hmac:` digest.
- **`kind: traceUrl`**: a request target as a span would record it. `expect` is the target a span may carry.
  - Listed secrets and sensitive-named parameters become `REDACTED`, for example `code`, `state`, `email`, `access_token`, `token`, `api_key` and `x-api-key`.
  - An email or IP in any other parameter becomes `{hash:X}`.
- **Credential-shape cases** (in `message` and `traceUrl`): `sk_` or `pat_` + 8 characters + `_` + 43 or more characters, or `ses_` + 43 or more characters. The prefix is kept and the secret part is replaced with `[REDACTED]` in messages and `REDACTED` in trace URLs. Covered cases include:
  - Several credentials in one message.
  - A key used as a parameter name.
  - A key under an unlisted parameter.
  - Near-misses left alone: a secret one character short, a bare public name like `sk_a1b2c3d4`, a short provider key like `sk_test_abc123`, and `addresses_<uuid>`.

## Relationships
- `shared/contracts/openapi.root.yaml` is the neighboring shared contract in the same cross-backend `shared/` area. This file doesn't reference it directly. Both are language-neutral specs that the BEnode and PHP implementations are expected to satisfy.

## Notes
- The masking code lives in each backend. These rows only pin the behavior.
- Normalisation before hashing: addresses are lowercased and the port is excluded. `Ada@Example.COM` hashes as `ada@example.com`, and the same address twice gives the same digest.
- `{hash:X}` is a placeholder for a keyed digest, so a runner must compute it with the backend's key.
- The marker differs by kind: `[REDACTED]` in messages, `REDACTED` (the OTel `url.query` style) in trace URLs.
- Credential matching has no word boundary, so a shape glued to other text is still hidden. The minimum lengths are exact, and shorter text is left alone.
