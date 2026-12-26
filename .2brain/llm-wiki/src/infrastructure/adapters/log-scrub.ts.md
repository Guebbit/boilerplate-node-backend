---
source: src/infrastructure/adapters/log-scrub.ts
source_sha256: cfea985cb24059fc769f031eeababd017ebfb44f5b8da0686d46333655fb0984
context_sha256: d347e4e127b458b89fe7df981080e8b39b63ebe67d9525964b44d903b7be5656
generated_at: 2026-12-24T23:42:07.161438+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/log-scrub.ts

## Purpose
Decides what part of an error or a message text may reach a log line or a telemetry span. It holds the sensitive-key-name list, scrubs known error classes down to identifying fields, and masks addresses and credential shapes inside free text, which redaction by key name never reads. It is shared by the log line and the span.

## Key elements
- `redactionRules`: the lists loaded once at import from `shared/rules/log-redaction.yaml` via `loadSharedRules`, validated by `logRedactionSchema`. A malformed file fails the boot.
- `SENSITIVE_FIELDS`: a `Set` of exact field names. It is the YAML list plus every cookie name marked `secret` in `cookieData`. It is exported so the logger test can assert each entry.
- `SENSITIVE_KEY_FRAGMENTS`: substrings that make a key sensitive wherever they appear. It is exported for the same test. `code` and broad patterns are deliberately excluded.
- `normalizeKey(key)`: lowercases a key and drops `_` and `-`, so camelCase, snake_case and kebab-case spellings match one entry.
- `isSensitiveKey(normalized)`: true on an exact match against the normalised `SENSITIVE_FIELDS` or on a contained fragment.
- `scrubError(error)`: returns scrubbed fields for known error classes, or `undefined` for any other error, in which case the caller keeps the error whole.
  - Mongo and Mongoose errors keep `name`, `code` and the `at ...` stack frames only, with no message. They are detected by `name` regex, also along the prototype chain, rather than by `instanceof`.
  - Nodemailer-shaped errors (those with `command`, `responseCode` and `response`) keep `name`, `code`, `responseCode`, `command`, and the message with the SMTP reply removed.
- `maskMessage(text, pseudonym)`: replaces emails, IPv6 and IPv4 addresses in one regex pass. Each address is lowercased before the `pseudonym` callback runs, so the result correlates with the hashed `email` and `ip` fields.
- `maskCredentialShapes(text, marker)`: replaces the secret part of `sk_`/`pat_` keys and `ses_` session ids with `marker`. The prefix stays, so the key can be identified and revoked.

## Relationships
- `src/infrastructure/config/shared-rules/load.ts` and `src/infrastructure/config/shared-rules/log-redaction.ts` supply the loader and the schema for the redaction rules. The generated JSON schema `shared/rules/schemas/log-redaction.generated.schema.json` describes the same file.
- `logger.ts` imports this module and applies the key lists, error scrubbing and masks to log lines.
- `src/infrastructure/runtime/otel-sdk.ts` imports it so spans follow the same rules. It does this before the instrumentations patch, so this module must not load winston.
- `src/app/error-handling.ts` is a graph neighbour. The file shows no direct interaction with it.
- `tests/unit/infrastructure/adapters/logger.test.ts` asserts each `SENSITIVE_FIELDS` and `SENSITIVE_KEY_FRAGMENTS` entry individually.
- `tests/unit/scripts/contracts/authorization-bundle.test.ts` is also a neighbour. The file shows no direct link to it.

## Notes
- It uses relative imports only, because `logger.ts` imports it and it sits on jest `globalSetup`'s chain.
- The behaviour is pinned by `shared/cases/log-redaction.cases.yaml` (kinds `message`, `traceUrl`), which the PHP twin also runs. The lists are shared, but each backend writes its own regular expressions.
- `maskCredentialShapes` is unconditional. `NODE_LOG_PERSONAL_FIELDS=plain` does not disable it. A second pass changes nothing.
- The credential regex has no word boundary and matches `{43,}` characters. A key glued to other text is still hidden. Any word ending in `ses_` followed by 43 or more such characters is also masked.
- The email pattern excludes a domain whose first label is digits followed by `x` (a retina image suffix). The IPv6 pattern needs `::` or all eight groups, so a clock time like `12:30:45` stays. The IPv4 pattern requires octets of 0–255.
- Redaction uses a denylist by design. An allowlist would hide every new field by default.
