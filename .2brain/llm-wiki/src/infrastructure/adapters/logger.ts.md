---
source: src/infrastructure/adapters/logger.ts
source_sha256: 2bb06f8e00159a5b770b834a69e623913c1bbcdd760fcbd82007b25040e8414a
context_sha256: 8883f1fbc5a5f71889cbbed0470ddeb7567bf2962ca30b7ee8e7f0eb8fb22143
generated_at: 2026-12-24T04:21:08.685859+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/logger.ts

## Purpose
Structured logging for the codebase, built on winston. It defines the `Logger` port that other tiers depend on instead of winston itself. It also holds the redaction logic that scrubs credentials and personal data from log records before they reach a transport.

## Key elements
- **`LogFields`**: type alias for `Record<string, unknown>`, the object form of a log call.
- **`Logger`**: a narrow interface with `debug`, `info`, `warn` and `error`, each taking `(string | LogFields, meta?)`. It also has `log(level, message, meta?)`, where the level is passed explicitly. A project can swap winston by satisfying only this interface.
- **`PERSONAL_FIELDS`**: a set built from `redactionRules.personalFields`. It is deliberately kept separate from the credential list (`SENSITIVE_FIELDS` in `log-scrub.ts`). Credentials are replaced and never hashed. Personal fields are hashed by default.
- **`resolvePersonalFieldMode()`**: returns `loggingConfig().NODE_LOG_PERSONAL_FIELDS`, one of `hash`, `redact` or `plain`. The default is `hash`. An unrecognised value is refused at boot by the config slice.
- **`applyPersonalFieldMode`** (internal): `plain` returns the value unchanged and `redact` returns `[REDACTED]`. `hash` returns `correlationDigest(value)`, a keyed hash (HMAC) truncated to 12 hex characters and prefixed `hmac:`.
- **`redactSensitiveFields(input, ancestors?)`**: recursively copies a value. It redacts sensitive keys, masks credential shapes in strings, and applies the personal-field mode. It is exported for unit testing.
- **`redactCredentials(input)`**: the same walk, but personal fields are left as they are. This suits a store that keeps `ip` readable, such as the audit row, and still must never hold a secret.
- **`redactWalk` / `redactEntries`** (internal): the shared recursive implementation.
  - Errors are serialised first.
  - A cycle is replaced with `[Circular]`.
  - Arrays are handled before objects.
  - Ancestors are tracked per path, so a shared reference reached by two routes is not treated as a cycle.
- **`maskText`** (internal): always masks credential shapes. Unless the mode is `plain`, it also masks email and IP addresses in message text through `maskMessage`.
- **`identifyingFields`** (internal): keeps only string or number values of `code`, `errno`, `syscall` and `status` from an error. These are restored because `restoreSplatError` drops an error's own fields.
- Error serialisation (the doc comment for `serializeError` begins at the end of the visible content):
  - Errors are turned into plain objects, since `Error` properties are non-enumerable.
  - Classes that quote data in their messages (database, SMTP) keep only identifying fields.
  - Other errors keep their message with addresses and credential shapes masked.
  - Stacks are omitted in production, but the top app frame is kept as `frame`.

## Relationships
- Imports `topAppFrame` from `./top-app-frame` and `toSemanticNames` from `./semantic-names`.
- Imports `isSensitiveKey`, `maskCredentialShapes`, `maskMessage`, `normalizeKey`, `redactionRules` and `scrubError` from `./log-scrub`.
- Reads `loggingConfig`, `isRelaxedEnvironment` and `PERSONAL_FIELD_MODES` from `../runtime/config`.
- Uses `correlationDigest` from `../security/pseudonymise` for hashing.
- Imports `getActiveSpanContext` from `../observability/span-context`.
- Graph neighbours that use it include the scenario runners and support files (`scenarios/*`, `scenarios/support/*`), the DB scripts (`scripts/db/*`), the contract scripts (`scripts/contracts/*`) and `k8s/drill.ts`. `docs/.vitepress/theme/MermaidDiagram.vue` is also listed as a neighbour. Only the neighbour list shows these links, not the visible file content.

## Notes
- The `./top-app-frame` import is relative on purpose. This file is on the import chain of `global-setup.ts` via `scenarios/support/ephemeral-mongo.ts`, which jest loads outside its normal module resolution. The `@infrastructure` alias passes `tsc` and `eslint` but fails at jest's globalSetup runtime.
- Redaction returns copies and never mutates the caller's objects.
- The marker string keeps log shape stable for parsers, so values are replaced rather than deleted.
- A keyed hash is used instead of a bare `sha256` because bare hashes of IPs and emails can be brute-forced.
- The doc comments mention `audit.ts` choosing the level per event for `log(level, …)` and the audit row as the intended use of `redactCredentials`.
- Docs reference: `docs/operate/winston.md#two-log-streams`.
