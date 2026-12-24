---
source: src/infrastructure/adapters/log-scrub.ts
source_sha256: cfea985cb24059fc769f031eeababd017ebfb44f5b8da0686d46333655fb0984
context_sha256: d347e4e127b458b89fe7df981080e8b39b63ebe67d9525964b44d903b7be5656
generated_at: 2026-12-24T04:20:49.066017+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/log-scrub.ts

## Purpose
Decides what of an error and of free-form message text may reach a log line or a span. It holds the sensitive-key-name list, a scrubber for known error classes, and two regex-based maskers for message text (addresses, and credential shapes), which redaction by key name never inspects. The masks are pinned by `shared/cases/log-redaction.cases.yaml` (kinds `message`, `traceUrl`), which the PHP twin also runs. The regexes themselves are not shared between backends.

## Key elements
- `redactionRules`: lists loaded at import from `shared/rules/log-redaction.yaml` via `loadSharedRules('log-redaction', logRedactionSchema)`. A malformed file fails the boot.
- `SENSITIVE_FIELDS`: a `Set` of exact sensitive field names. It is the YAML `sensitiveFields` plus the names of every `secret` cookie from `cookies.generated`. Exported so tests can assert every entry.
- `SENSITIVE_KEY_FRAGMENTS`: substrings that make a key sensitive anywhere in it, from the YAML `sensitiveKeyFragments`. Exported for the policy test.
- `normalizeKey(key)`: lowercases and drops `_` and `-`, so `refreshToken`, `x-api-key` and `new_password` compare equal to their other spellings.
- `isSensitiveKey(normalized)`: true for an exact match (the list is normalised once into an internal set) or a key containing a fragment. It expects an already normalised key.
- `scrubError(error)`: returns scrubbed fields for known error classes, or `undefined` for any other error. The caller keeps those whole.
  - Mongo/Mongoose/BSON errors (matched by `name` or by prototype-chain constructor name) keep `name`, `code` and only the `    at ...` stack frames. The message is dropped.
  - Nodemailer-shaped errors (having `command`, `responseCode` and `response`) keep `name`, `code`, `responseCode`, `command` and the message with the SMTP reply removed.
- `maskMessage(text, pseudonym)`: one regex pass replaces emails, IPv6 and IPv4 addresses. Each address is lowercased and passed to the `pseudonym` callback.
- `maskCredentialShapes(text, marker)`: replaces the secret part of `sk_`/`pat_` keys and `ses_` session ids, and keeps the prefix. It is idempotent.

## Relationships
- `shared/rules/schemas/log-redaction.generated.schema.json` and `src/infrastructure/config/shared-rules/log-redaction.ts`: the schema for the rules file. `logRedactionSchema` is passed to the loader.
- `src/infrastructure/config/shared-rules/load.ts`: `loadSharedRules` reads and validates the YAML at import.
- `src/infrastructure/adapters/logger.ts`: imports this module to redact log lines.
- `src/infrastructure/runtime/otel-sdk.ts`: imports it for span scrubbing, before the instrumentations patch. This is why it must not load winston.
- `src/app/error-handling.ts`: a graph neighbor. The file itself shows no direct interaction.
- `tests/unit/infrastructure/adapters/logger.test.ts`: asserts each `SENSITIVE_FIELDS` and `SENSITIVE_KEY_FRAGMENTS` entry individually.
- `tests/unit/scripts/contracts/authorization-bundle.test.ts`: a graph neighbor. The file shows no specific interaction.

## Notes
- Imports must stay relative and must not pull in winston. `logger.ts` imports this module, it sits on jest `globalSetup`'s chain, and `otel-sdk.ts` loads it early.
- The secret cookie names added to `SENSITIVE_FIELDS` come from `../http/cookies.generated`.
- Database errors are matched by `name` and prototype constructor names, not `instanceof`, because `mongodb` and `bson` are transitive dependencies and a duplicate copy would defeat `instanceof`.
- The key-fragment list deliberately omits `code` and broad `code|key|link` patterns. An allowlist design is rejected because it would hide new fields by default.
- Email matching skips a `<digits>x` first domain label (`logo@2x.png`). IPv6 needs `::` or all eight groups, so clock times survive. IPv4 octets are limited to 0–255.
- `CREDENTIAL_SHAPE` has no word boundary and uses `{43,}`, so a key glued to other text is still masked. Any word ending in `ses_` followed by 43 or more such characters is also masked. UUIDs and ObjectIds are too short to match.
- `maskCredentialShapes` is unconditional. `NODE_LOG_PERSONAL_FIELDS=plain` does not disable it.
