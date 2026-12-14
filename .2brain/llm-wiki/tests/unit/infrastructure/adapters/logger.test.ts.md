---
source: tests/unit/infrastructure/adapters/logger.test.ts
source_sha256: e1e2c448e579aa4bcca2405faf8f6bc95108c548f22d496811c6a4b4c504f623
context_sha256: 213322d8bf4d109531da472129fa10bb5134e591f70c43b03d962f8262456cc0
generated_at: 2026-12-14T08:59:27.524250+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/logger.test.ts

## Purpose
Unit tests for `src/infrastructure/adapters/logger.ts`, the shared logging boilerplate whose job is to keep credentials and personal data out of the log aggregator. The header notes the file was extended after a mutation-testing run (25.74% score, 73 survivors) to cover the production stack-trace guard, the winston format that wires in redaction, and two invariants: redaction never mutates its input, and the format returns the same object identity winston handed it.

## Key elements
- **`redactSensitiveFields` suite**: checks that primitives pass through unchanged. It also checks that sensitive keys become `[REDACTED]` regardless of case, nesting, or spelling (camelCase, kebab-case, e.g. `refreshToken`, `x-api-key`, `passwordConfirm`, `antibot-challenge-token`). Cycles are marked `[Circular]`, while shared (non-circular) references are preserved. Errors nested anywhere are serialised rather than logged as `{}`, and arrays are walked.
- **`serializeError` suite**: covers name/message extraction, custom error names, preserving `cause`, and wrapping non-Error values as `{ raw }`.
- **"what a message may quote" suite**: uses a Mongo duplicate-key error and a nodemailer refused-recipient error. Database errors keep name, code and stack but drop `message`. SMTP errors drop `response` and keep the codes. Addresses in other error messages are replaced by `correlationDigest(email)`, left plain when `NODE_LOG_PERSONAL_FIELDS=plain`, or replaced with `[REDACTED]` when it is `redact`.
- **Production stack guard suite**: the stack is omitted in production and for `undefined`, `''` and `'staging'`. Only `development` and `test` keep it. Name and message are still reported in production.
- **`errorAt(...frames)` helper**: builds an Error with a fixed stack so tests don't depend on where the error was created.
- **`serializeError, where it was thrown` suite**: starts at the end of the visible content, building paths from `process.cwd()`.
- **Imports under test**: `redactCredentials`, `redactFormat`, `semanticNamesFormat`, `traceContextFormat`, `resolveLogLevel`, `resolveConsoleFormat`, `resolvePersonalFieldMode`, `PERSONAL_FIELDS`. The test also imports `fast-check`, `winston`, `Writable`, `cookieData`, and OpenTelemetry's `trace`, `Span` and `SpanContext`.

## Relationships
- **`src/infrastructure/adapters/logger.ts`**: the module under test, supplying all the redaction, serialisation, format and resolver exports above.
- **`src/infrastructure/adapters/log-scrub.ts`**: supplies `SENSITIVE_FIELDS` and `SENSITIVE_KEY_FRAGMENTS`.
- **`src/infrastructure/security/pseudonymise.ts`**: `correlationDigest` computes the expected masked form of an email in error messages.
- **`tests/support/environment.ts`**: `setEnvironment` sets `NODE_ENV` and `NODE_LOG_PERSONAL_FIELDS` per test.
- **`tests/support/stub.ts`**: provides `asStub`.

## Notes
- Many behaviours depend on environment variables, so tests call `setEnvironment` before each assertion instead of relying on global state.
- Email is a PERSONAL field that gets hashed, not a SENSITIVE field that gets `[REDACTED]`. Nested-redaction tests use `username` so they exercise only `SENSITIVE_FIELDS`.
- Tests assert on contract names the API actually sends, since an exact-match list would miss them unless it carried them.
