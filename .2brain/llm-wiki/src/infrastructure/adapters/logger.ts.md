---
source: src/infrastructure/adapters/logger.ts
generated_at: 2026-12-14T07:43:33.392555+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/logger.ts

## Purpose
Structured logging built on winston. It defines the narrow `Logger` port that the rest of the codebase depends on, instead of depending on winston directly. It also holds the redaction logic that scrubs credentials and personal data from log records before they reach a transport.

## Key elements
- **`LogFields`**: type alias for `Record<string, unknown>`, the object form of a log call.
- **`Logger`** (interface): the logging port, with `debug`, `info`, `warn` and `error` taking `(input: string | LogFields, meta?)`. It also has `log(level, message, meta?)`, where the level is an explicit argument. `audit.ts` uses that form to pick a level per event.
- **`PERSONAL_FIELDS`**: a set built from `redactionRules.personalFields`. It is deliberately separate from the credential list (`SENSITIVE_FIELDS` in `log-scrub.ts`), so credentials are only ever replaced and never hashed-and-kept.
- **`resolvePersonalFieldMode()`**: returns `loggingConfig().NODE_LOG_PERSONAL_FIELDS`, one of `hash`, `redact` or `plain`. The default is `hash`.
- **`redactSensitiveFields(input, ancestors?)`**: recursively copies a value. Sensitive keys become `[REDACTED]`, credential shapes inside strings are masked, and personal string fields get the mode treatment. It returns copies and does not mutate its input.
- **`redactCredentials(input)`**: the same walk, but personal fields are left as they are. It is meant for stores such as the audit row that keep `ip` readable but must not hold secrets.
- **`redactWalk` / `redactEntries`** (internal): the shared recursive walk. Errors are serialised first, arrays are handled before objects, and cycles become `[Circular]`.
- **`maskText`** (internal): masks credential shapes in message text. Unless the mode is `plain`, it also masks email and IP addresses via `maskMessage`.
- **`applyPersonalFieldMode`** (internal): `plain` returns the value, `redact` returns `[REDACTED]`, and `hash` returns `correlationDigest(value)`. That digest is a keyed HMAC, truncated to 12 hex characters and prefixed `hmac:`.
- **`identifyingFields`** (internal): keeps `code`, `errno`, `syscall` and `status` from an error, only when they are strings or numbers. This restores fields that `restoreSplatError` drops.
- Error serialisation (`serializeError`, referenced but not visible in the shown portion): turns an `Error` into a plain object. Known data-quoting error classes (database, SMTP) keep only their identifying fields. Other errors keep their message with addresses and credential shapes masked. The stack is omitted in production, but its top app frame stays as `frame`.

## Relationships
- Imports `./top-app-frame` (`topAppFrame`), `./semantic-names` (`toSemanticNames`) and `./log-scrub` (`isSensitiveKey`, `maskCredentialShapes`, `maskMessage`, `normalizeKey`, `redactionRules`, `scrubError`) for the scrubbing and formatting helpers.
- Imports config from `../runtime/config` (`isRelaxedEnvironment`, `loggingConfig`, `PERSONAL_FIELD_MODES`).
- Imports `correlationDigest` from `../security/pseudonymise` for keyed hashing.
- Imports `getActiveSpanContext` from `../observability/span-context`.
- The `scenarios/*` files, `k8s/drill.ts` and the `scripts/*` files listed as graph neighbors are related through the dependency graph. Their exact use of this module is not visible in the shown portion. `scenarios/support/ephemeral-mongo.ts` is noted in the file's own comment as putting this file on `global-setup.ts`'s import chain.

## Notes
- The `top-app-frame` import is relative, not the `@infrastructure` alias. This file is on `global-setup.ts`'s import chain, which runs outside jest's normal module resolution, so an alias would resolve under `tsc` and `eslint` but fail at jest's globalSetup runtime.
- The `hash` default is deliberate. Defaults are rarely revisited, so the private setting is the one that ships.
- An unrecognised `NODE_LOG_PERSONAL_FIELDS` value is refused at boot by the config slice. It does not silently fall back.
- A keyed hash is used because bare hashes of IPs or common emails can be brute-forced quickly.
- Redaction is done on copies, because callers pass live request and domain objects. Only the current path is tracked for cycles, so an object reached twice by different routes is not marked circular.
- A key listed as sensitive always wins over the personal-field treatment.
