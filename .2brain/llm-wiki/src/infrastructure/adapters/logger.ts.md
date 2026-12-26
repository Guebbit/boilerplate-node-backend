---
source: src/infrastructure/adapters/logger.ts
source_sha256: 2bb06f8e00159a5b770b834a69e623913c1bbcdd760fcbd82007b25040e8414a
context_sha256: 8883f1fbc5a5f71889cbbed0470ddeb7567bf2962ca30b7ee8e7f0eb8fb22143
generated_at: 2026-12-24T23:42:27.136729+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/logger.ts

## Purpose
Structured logging layer built on winston. It defines the narrow `Logger` port the rest of the codebase depends on, and it holds the redaction logic that scrubs credentials and personal data from log records before they reach a transport. Part of the file is cut off in the source I was given. This page covers only the visible part: types, constants and the redaction and error-serialisation helpers.

## Key elements
- **`LogFields`**: `Record<string, unknown>`, the object form of a log call.
- **`Logger` (interface)**: the port other tiers use instead of winston. It has `debug`, `info`, `warn` and `error`, which take a string or a `LogFields` plus optional `meta` (a string, an `Error` or an object). It also has `log(level, message, meta?)`, where the level is passed explicitly (the file's comment says `audit.ts` picks it per event).
- **`PERSONAL_FIELDS`**: a `Set` built from `redactionRules.personalFields`. It is deliberately kept separate from the credential list (`SENSITIVE_FIELDS` in `log-scrub.ts`). Credentials are only ever replaced, never hashed and kept.
- **`resolvePersonalFieldMode()`**: returns `loggingConfig().NODE_LOG_PERSONAL_FIELDS`. The mode is `hash` (default), `redact` or `plain`.
- **`applyPersonalFieldMode`** (internal): applies the mode to one value. `plain` leaves it as is, `redact` gives `[REDACTED]`, and `hash` gives `correlationDigest(value)`, a keyed digest from `security/pseudonymise`.
- **`redactSensitiveFields(input, ancestors?)`**: returns a deep, redacted copy of the input. Sensitive keys become `[REDACTED]`, personal string fields get the mode treatment, and credential shapes in strings are masked.
- **`redactCredentials(input)`**: the same walk, but personal fields are left untouched. It is meant for stores such as the audit row that keep `ip` readable but must never hold secrets.
- **`redactWalk` / `redactEntries`** (internal): the shared recursive walk.
  - `Error`s are serialised first, via `serializeError`, which is referenced in the visible code but defined past the cut.
  - Arrays are mapped.
  - Cycles become `[Circular]`. Only the current path counts, so a shared object reached twice is not a cycle.
- **`maskText`** (internal): masks credential shapes always. Unless the mode is `plain`, it also masks emails and IPs via `maskMessage`.
- **`identifyingFields(error)`** (internal): keeps `code`, `errno`, `syscall` and `status` when they are strings or numbers. `restoreSplatError` drops these along with winston's other merged error fields, so they are put back here.
- The doc comment for the error-normalising function is visible, but its body is not. As described, it keeps only identifying fields for known data-quoting errors (database, SMTP). Other errors keep their masked message. In production the stack is omitted and only the top app frame is kept as `frame`.

## Relationships
- **Imports:**
  - `./top-app-frame`
  - `./semantic-names`
  - `./log-scrub`, for key and shape matching and error scrubbing
  - `../runtime/config`, for `loggingConfig`, `isRelaxedEnvironment` and `PERSONAL_FIELD_MODES`
  - `../security/pseudonymise`
  - `../observability/span-context`
- **`scenarios/support/ephemeral-mongo.ts`:** a graph neighbor. According to the file's own comment, this file sits on `global-setup.ts`'s import chain through it. This is why the imports are relative.
- **Other neighbors:** the scripts and scenario files in the graph (`scenarios/*`, `scripts/db/*`, `scripts/contracts/*`, `k8s/drill.ts`) are related through the dependency graph. The visible portion doesn't show how each one uses the logger.

## Notes
- Imports are relative, not the `@infrastructure` alias. The file is loaded by jest's `globalSetup`, outside normal module resolution, where an alias would fail at runtime.
- The redaction functions return copies and never mutate their input, because callers often pass live request or domain objects.
- `hash` uses a keyed digest, not a bare hash, so values such as IPs and emails can't be brute-forced. The comment says the digest is truncated to 12 hex characters (48 bits) and carries an `hmac:` prefix.
- An unrecognised `NODE_LOG_PERSONAL_FIELDS` value is refused at boot by the config slice. It doesn't fall back to a default.
- Redaction uses the fixed string `[REDACTED]` instead of deleting keys, so the log shape stays stable for parsers.
- Error fields are non-enumerable, so `JSON.stringify(new Error())` gives `{}`. Errors nested anywhere in the input are serialised first for this reason.
