---
source: src/infrastructure/adapters/log-scrub.ts
source_sha256: edb9bd3b26ed654e889bb1eaacb5fc3307c42a2bc800bafc6b86354128a25a99
context_sha256: df813a33ecb038eacb60c5b09e1c7d0b4d47ef0501631b898f5155a737345a69
generated_at: 2026-12-29T05:15:24.113625+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/log-scrub.ts

## Purpose
Decides what of an error or a message text may reach a log line or a span. It holds the sensitive-key lists, the stand-in for personal values, scrubbing of known error classes, and masks for addresses and credential-shaped strings in free text. Redaction by key name never reads message text, so the message masks cover that gap.

## Key elements
- `REDACTED`: the fixed `[REDACTED]` marker. It is a fixed string, not a deletion, so log shape stays stable.
- `personalFieldStandIn(value)`: applies the `NODE_LOG_PERSONAL_FIELDS` policy.
  - `plain` returns the value.
  - `redact` returns `REDACTED`.
  - `hash` returns `correlationDigest(value)`. It falls back to `REDACTED` when `NODE_PSEUDONYM_KEY` is unset, so a log call never throws.
- `redactionRules`: the lists loaded from the shared `log-redaction` rules via `loadSharedRules` and `logRedactionSchema`. They are loaded once at import, and a malformed file fails the boot.
- `SENSITIVE_FIELDS`: a `Set` of the rule file's `sensitiveFields` plus the names of cookies marked `secret` in `cookieData`.
- `SENSITIVE_KEY_FRAGMENTS`: substrings that make a key sensitive wherever they appear.
- `normalizeKey(key)`: lowercases and drops `_` and `-`, so camelCase, snake_case and kebab-case spellings all match.
- `isSensitiveKey(normalized)`: true for an exact match in the normalised field set or a key containing a fragment.
- `scrubError(error)`: returns scrubbed fields for known error classes, or `undefined` for any other error.
  - Database errors (Mongo, Mongoose, BSON) keep name, code and stack frames only.
  - Nodemailer-shaped errors (those with `command`, `responseCode` and `response`) keep name, code, `responseCode`, `command` and the message minus the SMTP reply.
- `maskMessage(text, pseudonym)`: replaces emails, IPv6 and IPv4 addresses in one pass. Each address is lowercased and passed through the caller's `pseudonym` function.
- `maskCredentialShapes(text, marker)`: masks the secret part of `sk_`/`pat_` keys and `ses_` session ids, keeping the prefix.

## Relationships
- `src/infrastructure/config/shared-rules/load.ts` and `log-redaction.ts` supply the loader and schema for the redaction lists.
- `src/infrastructure/runtime/config.ts` provides `loggingConfig()`, which gives `NODE_LOG_PERSONAL_FIELDS`.
- `src/infrastructure/security/config.ts` provides `pseudonymConfig()`, which gives `NODE_PSEUDONYM_KEY`.
- `src/infrastructure/security/pseudonymise.ts` provides `correlationDigest` for the `hash` mode.
- `../http/cookies.generated` supplies the secret cookie names for `SENSITIVE_FIELDS`. It is not in the neighbor list.
- `src/infrastructure/adapters/logger.ts` imports this module for log lines.
- `src/infrastructure/runtime/otel-sdk.ts` imports it for spans, before the instrumentations patch.
- `src/app/error-handling.ts` is a graph neighbor. This file shows no direct interaction with it, so it probably uses the scrubbing helpers for errors.
- `tests/unit/infrastructure/adapters/logger.test.ts` asserts every entry of `SENSITIVE_FIELDS` and `SENSITIVE_KEY_FRAGMENTS`.
- `tests/unit/scripts/contracts/authorization-bundle.test.ts` is a graph neighbor. This file shows no direct interaction with it.

## Notes
- Use relative imports only. `logger.ts` imports this module and it sits on jest `globalSetup`'s chain.
- Nothing here may load winston, because `otel-sdk.ts` imports this module before the instrumentations patch.
- The masks are pinned by `shared/cases/log-redaction.cases.yaml`, which the PHP twin also runs. The regular expressions are not shared, so each backend writes its own.
- `maskCredentialShapes` is unconditional. `NODE_LOG_PERSONAL_FIELDS=plain` does not turn it off, and a second pass changes nothing.
- The credential regex has no word boundary and requires 43 or more characters, so a key glued to other text is still hidden. The frontend has a matching `WHOLE_KEY` pattern in its router, and both must change together.
- The `hash` digest is a keyed HMAC truncated to 12 hex characters, prefixed `hmac:`. It is a correlation aid, not a security boundary.
- Database errors are detected by `name` and by walking the prototype chain, not by `instanceof`, because duplicate copies of `mongodb` or `bson` would break `instanceof`.
- Deliberately not in the key fragments: `code`. An allowlist design was rejected because it would hide every new field by default.
