---
source: tests/unit/infrastructure/adapters/logger.test.ts
source_sha256: 14f2ec0f5289d17e18e6b4d4c74572e589b948c0fd42447afdf39f3b8de7cdb8
context_sha256: 213322d8bf4d109531da472129fa10bb5134e591f70c43b03d962f8262456cc0
generated_at: 2026-12-24T23:40:27.947065+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/logger.test.ts

## Purpose
Unit tests for `src/infrastructure/adapters/logger.ts`, the shared logging boilerplate whose job is to keep credentials and personal data out of log aggregators. The file header states it was written to kill mutation-testing survivors (25.74% score, 73 survivors) in three areas: the production stack-trace guard, the winston format that wires redaction into the pipeline, and two documented invariants (redaction never mutates its input; the format returns the same object identity winston gave it).

## Key elements
The visible portion covers these `describe` blocks:
- **`redactSensitiveFields`**
  - Primitives pass through unchanged.
  - Sensitive keys become `[REDACTED]`: password, token, authorization, cookie, and API-contract names such as `passwordConfirm`, `newSecret` and `antibot-challenge-token`.
  - Matching is case-insensitive and covers camelCase and kebab-case spellings.
  - Nested objects and arrays are handled.
  - Cycles become `'[Circular]'`, while an object shared by two routes is kept as-is.
  - Nested `Error`s are serialised rather than logged as `{}`.
- **`serializeError`**
  - Returns name and message, keeps `cause`, and wraps non-Errors as `{ raw }`.
  - Custom error names are preserved.
- **`serializeError — what a message may quote`**
  - A Mongo duplicate-key error keeps its name, code and stack but drops the message, so the email address is not leaked.
  - A nodemailer error is truncated to `'Mail command failed'`, keeps `code`, `command` and `responseCode`, and drops `response`.
  - Errors nested as a `cause` or inside lists are scrubbed too.
  - Other errors have addresses in the message replaced with `correlationDigest(email)`.
  - `NODE_LOG_PERSONAL_FIELDS` of `plain` leaves the message readable, and `redact` swaps the address for `[REDACTED]`.
- **`serializeError — the production stack guard`**
  - The stack is omitted when `NODE_ENV` is `production`, unset, empty or `staging`.
  - The stack is kept only for `development` and `test`.
  - Name and message still appear in production.
- **`errorAt(...frames)`**: helper that builds an Error with a fixed stack.
- **`serializeError, where it was thrown`**: starts here with a production test that the top app frame is kept while the stack stays out. The visible content stops partway through this block.

The imports also bring in `PERSONAL_FIELDS`, `redactFormat`, `semanticNamesFormat`, `traceContextFormat`, `resolveLogLevel`, `resolveConsoleFormat`, `resolvePersonalFieldMode`, `SENSITIVE_FIELDS`, `SENSITIVE_KEY_FRAGMENTS`, `fast-check`, `winston`, `Writable` and OpenTelemetry `trace`. None of these are used in the visible portion.

## Relationships
- **`src/infrastructure/adapters/logger.ts`**: the module under test. It supplies the redaction, error-serialisation, winston format and `resolve*` helpers.
- **`src/infrastructure/adapters/log-scrub.ts`**: imported for `SENSITIVE_FIELDS` and `SENSITIVE_KEY_FRAGMENTS`.
- **`src/infrastructure/security/pseudonymise.ts`**: `correlationDigest` computes the expected masked value for addresses in error messages.
- **`tests/support/environment.ts`**: `setEnvironment` sets `NODE_ENV` and `NODE_LOG_PERSONAL_FIELDS` per test.
- **`tests/support/stub.ts`**: `asStub` is imported, but the visible portion doesn't use it.

## Notes
- Many assertions on environment-dependent behaviour (stack guard, personal-field mode) rely on `setEnvironment` being called at the start of each test.
- Test comments explain intent, for example that `email` is a personal field that gets hashed, so the nested-redaction case uses `username` instead.
