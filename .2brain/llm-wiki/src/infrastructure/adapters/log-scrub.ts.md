---
source: src/infrastructure/adapters/log-scrub.ts
source_sha256: c0dea6a82b15e48ce5acd41e4959c13fb61e27c98b1c5ab6ae00ba1fc14e46e9
context_sha256: d347e4e127b458b89fe7df981080e8b39b63ebe67d9525964b44d903b7be5656
generated_at: 2026-12-14T10:33:50.992335+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/log-scrub.ts

## Purpose
Decides what of an error and of free-form message text may reach a log line or a span. It holds the key-name redaction policy, scrubbing for known error classes, and regex masks for addresses and credential shapes in message text, which key-name redaction never inspects. It is written to be import-light (relative imports only, no winston) so it can sit on jest `globalSetup`'s chain and be loaded by `otel-sdk.ts` before instrumentations patch.

## Key elements
- `redactionRules`: the lists loaded at import from `shared/rules/log-redaction.yaml` via `loadSharedRules('log-redaction', logRedactionSchema)`. A malformed file fails the boot.
- `SENSITIVE_FIELDS`: a `Set` of exact sensitive field names. It is the YAML's `sensitiveFields` plus every cookie name marked `secret` in `cookieData` (imported from `../http/cookies.generated`). Exported for per-entry policy tests.
- `SENSITIVE_KEY_FRAGMENTS`: substrings that make a key sensitive anywhere in it (from `redactionRules.sensitiveKeyFragments`). Exported for the same reason.
- `normalizeKey(key)`: lowercases and drops `_` and `-`, so `refreshToken`, `x-api-key` and `new_password` compare equal to one list entry.
- `isSensitiveKey(normalized)`: true if the normalised key is an exact entry (the module's own normalised set) or contains a fragment.
- `scrubError(error)`: returns scrubbed fields for known error classes, or `undefined` for any other error (the caller then keeps it whole).
  - Database errors (Mongo/Mongoose/BSON, matched by `name` or by a prototype-chain constructor name): `name`, `code` and only the `at ...` stack frames, never the message.
  - Nodemailer-shaped errors (has `command`, `responseCode` and `response`): `name`, `code`, `responseCode`, `command`, and the message with the SMTP reply removed.
- `maskMessage(text, pseudonym)`: replaces emails, IPv6 and IPv4 addresses in one regex pass with `pseudonym(address.toLowerCase())`. The result stays correlatable with the hashed `email` and `ip` fields.
- `maskCredentialShapes(text, marker)`: replaces the secret part of API keys (`sk_<8 chars>_…`) and session ids (`ses_…`) with `marker`, keeping the prefix. It is idempotent.

## Relationships
- `src/infrastructure/config/shared-rules/load.ts` and `src/infrastructure/config/shared-rules/log-redaction.ts`: the rules file is read through `loadSharedRules` and validated with `logRedactionSchema`. `shared/rules/schemas/log-redaction.generated.schema.json` is the generated schema for the same file.
- `src/infrastructure/adapters/logger.ts`: imports this module, using the key lists, `scrubError` and the masks on log lines. It is the main consumer.
- `src/infrastructure/runtime/otel-sdk.ts`: imports it for span scrubbing, before the instrumentations patch, which is why it must not load winston.
- `src/app/error-handling.ts`: a graph neighbour; no interaction is visible in this file.
- `tests/unit/infrastructure/adapters/logger.test.ts`: asserts every `SENSITIVE_FIELDS` and `SENSITIVE_KEY_FRAGMENTS` entry individually.
- `tests/unit/scripts/contracts/authorization-bundle.test.ts`: a graph neighbour; no interaction is visible in this file.

## Notes
- The masks are pinned by `shared/cases/log-redaction.cases.yaml` (kinds `message`, `traceUrl`), which the PHP twin also runs. The regexes themselves are not shared; each backend writes its own.
- Fragments deliberately exclude `code` and broad `code|key|link` patterns. An allowlist design is explicitly rejected because it would hide every new field by default.
- `maskCredentialShapes` is unconditional: `NODE_LOG_PERSONAL_FIELDS=plain` does not disable it. It has no word boundary, so a key glued to other text is still masked. As a result, any text ending in `ses_` followed by 43 or more `[\w-]` characters is masked too.
- The address regex avoids false positives: the retina-image suffix in an email-like string (`<digits>x` as the domain's first label), clock times like `12:30:45`, and out-of-range IPv4 like `999.1.1.1` are left alone.
- Database errors are detected by name rather than `instanceof` because `mongodb` and `bson` are transitive dependencies, and a duplicate copy would make `instanceof` return false.
