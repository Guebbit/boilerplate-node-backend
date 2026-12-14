---
source: src/infrastructure/adapters/log-scrub.ts
source_sha256: c0dea6a82b15e48ce5acd41e4959c13fb61e27c98b1c5ab6ae00ba1fc14e46e9
context_sha256: d347e4e127b458b89fe7df981080e8b39b63ebe67d9525964b44d903b7be5656
generated_at: 2026-12-14T07:43:14.262790+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/log-scrub.ts

## Purpose
Decides what of an error and of a message text may reach a log line or a span. It holds the sensitive-key lists, scrubs known error classes (database, SMTP) of data-bearing messages, and masks email/IP addresses and credential-shaped strings in free text, which key-name redaction never reads. The masks are pinned by `shared/cases/log-redaction.cases.yaml`, which the PHP twin also runs. The regular expressions themselves are not shared between backends.

## Key elements
- `redactionRules`: lists loaded once at import from `shared/rules/log-redaction.yaml` via `loadSharedRules` and `logRedactionSchema`. A malformed file fails the boot.
- `SENSITIVE_FIELDS`: a `Set` of exact sensitive names. It is the YAML's `sensitiveFields` plus every cookie name marked `secret` in `cookieData`.
- `SENSITIVE_KEY_FRAGMENTS`: substrings that make a key sensitive anywhere in it (from `redactionRules.sensitiveKeyFragments`).
- `normalizeKey(key)`: lowercases and drops `_` and `-`, so `newPassword`, `new_password` and `new-password` compare equal.
- `isSensitiveKey(normalized)`: true on an exact match against the normalised `SENSITIVE_FIELDS` or on a fragment substring match.
- `scrubError(error)`: returns scrubbed fields for known error classes, or `undefined` so the caller keeps the error whole.
  - Mongo/Mongoose/BSON errors: `name`, `code` and only the `    at ...` stack frames, with no message.
  - Nodemailer-shaped errors (having `command`, `responseCode` and `response`): `name`, `code`, `responseCode`, `command`, and the message with the SMTP reply removed.
- `maskMessage(text, pseudonym)`: replaces emails, IPv6 and IPv4 addresses in one pass. It lowercases each address before passing it to the `pseudonym` callback, so the result matches the hashed `email` and `ip` fields.
- `maskCredentialShapes(text, marker)`: replaces the secret part of `sk_<8 chars>_<43+ chars>` API keys and `ses_<43+ chars>` session ids, keeping the prefix.

## Relationships
- `src/infrastructure/config/shared-rules/load.ts` and `log-redaction.ts`: supply `loadSharedRules` and the `logRedactionSchema` used to load and validate the lists. The schema corresponds to `shared/rules/schemas/log-redaction.generated.schema.json`.
- `src/infrastructure/adapters/logger.ts`: imports this module and applies the lists, `scrubError` and the masks to log lines.
- `src/infrastructure/runtime/otel-sdk.ts`: imports this module so spans get the same scrubbing.
- `src/app/error-handling.ts`: a graph neighbour, but this file shows no direct interaction.
- `tests/unit/infrastructure/adapters/logger.test.ts`: asserts every entry of `SENSITIVE_FIELDS` and `SENSITIVE_KEY_FRAGMENTS` individually (the reason they are exported).
- `tests/unit/scripts/contracts/authorization-bundle.test.ts`: a graph neighbour; this file shows no direct interaction.

## Notes
- Use relative imports only. `logger.ts` imports this module, and it sits on jest `globalSetup`'s chain.
- Nothing here may load winston, because `otel-sdk.ts` imports this module before the instrumentations patch.
- Database errors are detected by `name` and by walking the prototype chain, not by `instanceof`. `mongodb` and `bson` are transitive dependencies, and a second copy would make `instanceof` return false.
- `code` and broad `code|key|link` patterns are deliberately not sensitive fragments. An allowlist was rejected because it would hide new fields by default.
- `maskCredentialShapes` is unconditional: `NODE_LOG_PERSONAL_FIELDS=plain` does not disable it. It is idempotent.
- The credential regex has no word boundary, so a key glued to other text is still masked. The cost is that any word ending in `ses_` followed by 43 or more characters is masked too.
- The address regex keeps retina-suffix addresses (a first domain label like `2x`), clock times like `12:30:45`, and out-of-range octets like `999.1.1.1`.
