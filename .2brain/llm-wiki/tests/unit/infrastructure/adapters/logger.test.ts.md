---
source: tests/unit/infrastructure/adapters/logger.test.ts
source_sha256: e1e2c448e579aa4bcca2405faf8f6bc95108c548f22d496811c6a4b4c504f623
context_sha256: aad11728c2e73a9421a3dd0d63960483f61f4a3d6e8df53b27fa909bb8ed85f6
generated_at: 2026-12-14T13:41:24.832213+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/logger.test.ts

## Purpose
Unit tests for `src/infrastructure/adapters/logger.ts`, the shared logging boilerplate whose job is to keep credentials and personal data out of log aggregators. The file was written to close mutation-testing gaps (the header cites 25.74% mutation score, 73 survivors). The gaps were the production stack-trace guard, the winston format that wires redaction into the pipeline, and two unchecked invariants: redaction never mutates its input, and the format returns the same object identity winston handed it.

## Key elements
- **`redactSensitiveFields` suite**:
  - Primitives pass through unchanged.
  - Sensitive keys (`password`, `access_token`, `authorization`, `cookie`) become `[REDACTED]`. Matching is case-insensitive and covers camelCase and kebab-case spellings (`refreshToken`, `x-api-key`, `xApiKey`).
  - API contract names such as `passwordConfirm`, `newSecret` and `antibot-challenge-token` are redacted.
  - Nested objects and arrays are handled.
  - Cycles are replaced with `'[Circular]'`, while an object shared by two routes is kept as-is.
  - Errors nested anywhere are serialised rather than logged as `{}`.
- **`serializeError` suite**:
  - Returns `name` and `message`, keeps `cause`, and wraps non-Errors as `{ raw }`.
  - Preserves custom error names.
- **"what a message may quote" suite**:
  - Uses fake Mongo duplicate-key and nodemailer refused-recipient errors containing an email address.
  - A database error is reduced to name, code and stack, with no `message`.
  - An SMTP error keeps `message: 'Mail command failed'`, `code`, `command` and `responseCode`, and drops `response`.
  - In other errors, an address in the message is masked with `correlationDigest(EMAIL)`.
  - `NODE_LOG_PERSONAL_FIELDS` set to `plain` leaves the message readable, and `redact` writes `[REDACTED]`.
- **"production stack guard" suite**:
  - The stack is included only when `NODE_ENV` is `development` or `test`.
  - It is omitted in production and also for `undefined`, `''` and `'staging'`.
  - Name and message are still reported in production.
- **`errorAt(...frames)` helper**: builds an Error with a synthetic stack. It is used by the "where it was thrown" suite, which starts at the end of the visible content.
- **Imports**: the file imports `PERSONAL_FIELDS`, `redactFormat`, `semanticNamesFormat`, `traceContextFormat`, `resolveLogLevel`, `resolveConsoleFormat`, `resolvePersonalFieldMode`, `SENSITIVE_FIELDS`, `SENSITIVE_KEY_FRAGMENTS`, `fast-check`, `winston`, `Writable` and OpenTelemetry `trace`. The visible portion does not use them.

## Relationships
- **`src/infrastructure/adapters/logger.ts`**: the module under test. It supplies the redaction, error-serialisation, winston format and `resolve*` exports.
- **`src/infrastructure/adapters/log-scrub.ts`**: supplies `SENSITIVE_FIELDS` and `SENSITIVE_KEY_FRAGMENTS`, which the tests import.
- **`src/infrastructure/security/pseudonymise.ts`**: supplies `correlationDigest`, used to compute the expected masked form of an email in error messages.
- **`tests/support/environment.ts`** (`@tests/environment`): `setEnvironment` sets `NODE_ENV` and `NODE_LOG_PERSONAL_FIELDS` per test.
- **`tests/support/stub.ts`** (`@tests/stub`): `asStub` is imported for typed stubs.
- **`src/modules/account/services/profile.ts`, `src/modules/locales/services/languages.ts`, `src/modules/webhooks/services/subscriptions.ts`**: listed as graph neighbors. The visible portion shows no direct interaction with them. The "where it was thrown" suite, which builds a path under `src/modules/…`, may reference them.

## Notes
- Several cases are written to kill specific surviving mutants. The comments explain the security reasoning, for example that stack traces expose filesystem paths.
- The Mongo and nodemailer errors are hand-built with `Object.assign`, so the tests don't need those libraries.
- `errorAt` makes the tests independent of where the error was constructed.
- Environment-dependent behaviour is controlled only through `setEnvironment`.
