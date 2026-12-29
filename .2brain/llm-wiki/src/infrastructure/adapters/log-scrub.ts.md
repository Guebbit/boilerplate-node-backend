---
source: src/infrastructure/adapters/log-scrub.ts
source_sha256: 7146b354109d131bd7021a72605371960e63fd9e180d1e147f7f20eaa2261342
context_sha256: df813a33ecb038eacb60c5b09e1c7d0b4d47ef0501631b898f5155a737345a69
generated_at: 2026-12-29T06:02:42.777743+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/log-scrub.ts

## Purpose
Decides what of an error or a message text may reach a log line or a span. It holds the credential key-name lists, the stand-in for personal values, error scrubbing for database and mail errors, and masks for addresses and credential-shaped strings in free text. The masks are pinned by `shared/cases/log-redaction.cases.yaml`, which the PHP twin also runs. The regular expressions themselves are not shared.

## Key elements
- `REDACTED`: the fixed `[REDACTED]` marker. It is a fixed string rather than a deletion so log shape stays stable.
- `personalFieldStandIn(value)`: returns the stand-in for a personal value according to `NODE_LOG_PERSONAL_FIELDS`.
  - `plain` returns the value itself.
  - `redact` returns `REDACTED`.
  - Otherwise (`hash`) it returns `correlationDigest(value)`.
  - If `NODE_PSEUDONYM_KEY` is unset, `hash` falls back to `REDACTED`, because a log call must not throw.
- `redactionRules`: the lists loaded from `log-redaction.yaml` through `loadSharedRules` and `logRedactionSchema`. It loads once at import, and a malformed file fails the boot.
- `SENSITIVE_FIELDS`: a `Set` of the YAML's `sensitiveFields` plus the names of cookies marked `secret` in `cookieData`.
- `SENSITIVE_KEY_FRAGMENTS`: the YAML's substring fragments, which make a key sensitive wherever they appear in it.
- `normalizeKey(key)`: lowercases a key and drops `_` and `-`.
- `isSensitiveKey(normalized)`: true for an exact match in the normalised field set or a key containing a fragment.
- `scrubError(error)`: returns scrubbed fields for known error classes, or `undefined` for any other error.
  - Mongo/Mongoose errors, detected by name and prototype chain: it keeps `name`, `code` and the stack frames (`at ...` lines) and drops the message.
  - Nodemailer-shaped errors (having `command`, `responseCode` and `response`): it keeps `name`, `code`, `responseCode` and `command`, and the message with the SMTP reply removed.
- `maskMessage(text, pseudonym)`: replaces emails, IPv6 and IPv4 addresses in one pass with `pseudonym(address.toLowerCase())`.
- `maskCredentialShapes(text, marker)`: masks the secret part of `sk_`/`pat_` keys and `ses_` session ids and keeps the prefix. It is unconditional and idempotent.

## Relationships
- `src/infrastructure/adapters/logger.ts` imports this file. `tests/unit/infrastructure/adapters/logger.test.ts` asserts every `SENSITIVE_FIELDS` and `SENSITIVE_KEY_FRAGMENTS` entry individually.
- `src/infrastructure/runtime/otel-sdk.ts` imports it so spans follow the same policy as log lines.
- `src/infrastructure/config/shared-rules/load.ts` and `log-redaction.ts` supply the loader and schema for the redaction rules.
- `src/infrastructure/runtime/config.ts` provides `loggingConfig()`, which supplies `NODE_LOG_PERSONAL_FIELDS`.
- `src/infrastructure/security/config.ts` provides `pseudonymConfig()`, which supplies `NODE_PSEUDONYM_KEY`.
- `src/infrastructure/security/pseudonymise.ts` provides `correlationDigest`.
- The file also imports `cookieData` from `../http/cookies.generated`.
- `src/app/error-handling.ts` and `tests/unit/scripts/contracts/authorization-bundle.test.ts` are graph neighbours. This file's content does not show how either one uses it.

## Notes
- Use relative imports only. `logger.ts` imports this file, and it sits on jest `globalSetup`'s chain.
- Nothing here may load winston, because `otel-sdk.ts` imports this file before the instrumentations patch.
- Database errors are matched by `name` and prototype-chain constructor names, not `instanceof`. `mongodb` and `bson` are transitive dependencies, and a second copy would make `instanceof` false.
- `hash` mode produces a keyed, truncated digest (12 hex characters, `hmac:` prefix). It is a log-correlation aid, not a security boundary.
- Stored emails are lowercase, so addresses are lowercased before pseudonymising. A quoted `Ada@Example.com` then hashes like the `email` field.
- The email pattern skips retina-style suffixes such as `logo@2x.png`. The IPv6 pattern requires `::` or all eight groups, so clock times stay. IPv4 octets must be 0-255.
- The credential pattern has no word boundary, so a glued key is still masked. It matches `{43,}` characters, so any word ending in `ses_` followed by 43 or more such characters is also masked.
- The frontend's `WHOLE_KEY` in `<paired-frontend>/src/app/router/index.ts` cuts the same key shapes out of addresses. Change both together.
- The key lists use a denylist on purpose. `code` and broad `code|key|link` patterns are deliberately left out.
