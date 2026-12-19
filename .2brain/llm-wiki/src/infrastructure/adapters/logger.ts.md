---
source: src/infrastructure/adapters/logger.ts
source_sha256: 121c31c0365b0cd6a341a5ed078414ff1ffa3a1102cfc415f72a53828842c95e
context_sha256: 8883f1fbc5a5f71889cbbed0470ddeb7567bf2962ca30b7ee8e7f0eb8fb22143
generated_at: 2026-12-19T04:38:20.069710+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/logger.ts

## Purpose
Structured logging for the codebase, built on winston. It defines the narrow `Logger` port that other tiers depend on instead of winston itself. It also holds the redaction logic that scrubs credentials and personal data from log records before they reach a transport. See `docs/operate/winston.md#two-log-streams`.

## Key elements
- **`LogFields`**: a `Record<string, unknown>` type for the object form of a log call.
- **`Logger` interface**: the port. It has `debug`, `info`, `warn` and `error`, each taking `string | LogFields` plus optional `meta`. It also has `log(level, message, meta?)`, where the level is an explicit argument (`audit.ts` picks it per event).
- **`PERSONAL_FIELDS`**: a `Set` built from `redactionRules.personalFields`. It is deliberately separate from the credential list in `log-scrub.ts`, because credentials are replaced and never hashed.
- **`resolvePersonalFieldMode()`**: returns `loggingConfig().NODE_LOG_PERSONAL_FIELDS`. The modes are `hash` (the default), `redact` and `plain`.
- **`applyPersonalFieldMode`** (internal): applies the resolved mode to a string. `hash` uses `correlationDigest`, a keyed hash (the code comment says it is truncated to 12 hex characters and prefixed `hmac:`), so a user's log lines stay correlatable. `redact` gives `[REDACTED]`. `plain` leaves the value as is.
- **`redactSensitiveFields(input)`**: a recursive copy that redacts credentials and applies the personal-field mode. It is exported for unit tests.
- **`redactCredentials(input)`**: the same walk with personal fields left alone. It is meant for stores such as the audit row that keep `ip` readable but must never hold secrets.
- **`redactWalk` / `redactEntries`** (internal): the shared walk.
  - `Error` instances are serialised first.
  - Strings get credential shapes masked.
  - Sensitive keys become `[REDACTED]`.
  - Personal string fields get the mode treatment.
  - Everything else is recursed into.
- **`maskText`** (internal): masks credential shapes in message text. Unless the mode is `plain`, it also masks email and IP addresses via `maskMessage`.
- **`identifyingFields`** (internal): keeps `code`, `errno`, `syscall` and `status` from an error when they are strings or numbers.
- **Error serialisation** (`serializeError`): it turns non-enumerable `Error` properties into a plain object. Known data-quoting error classes keep only their identifying fields, and other errors keep a masked message. The stack is omitted in production, but its top app frame is kept as `frame`. The rest of the file is not shown here.

## Relationships
- **Imports** helpers from `./top-app-frame`, `./semantic-names` and `./log-scrub` (`isSensitiveKey`, `maskCredentialShapes`, `maskMessage`, `normalizeKey`, `redactionRules`, `scrubError`).
- **Imports** `../runtime/config` (`isRelaxedEnvironment`, `loggingConfig`, `PERSONAL_FIELD_MODES`), `../security/pseudonymise` (`correlationDigest`) and `../observability/span-context` (`getActiveSpanContext`).
- **`scenarios/support/ephemeral-mongo.ts`** is on the import chain that reaches this file from jest's global setup, according to the file's own comment.
- The other listed scenario, k8s, docs and script files are graph neighbors. No interaction with them is visible in the shown code.

## Notes
- It uses **relative imports, not the `@infrastructure` alias**. The file is on jest `globalSetup`'s import chain, which runs outside jest's module resolution, so an alias would resolve at `tsc`/`eslint` time but fail at runtime.
- The redaction functions return **copies**, never mutating the caller's live objects.
- Cycles are replaced with `[Circular]`. Only the current ancestor path counts, so an object reached twice by different routes is not marked circular.
- Credential keys always win over personal-field handling.
- An unrecognised `NODE_LOG_PERSONAL_FIELDS` value is refused at boot by the config slice and does not fall back to a default.
- The credential and personal-field lists are intentionally kept separate so that a credential is never hashed and kept.
