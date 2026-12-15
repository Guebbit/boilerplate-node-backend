---
source: src/infrastructure/adapters/logger.ts
source_sha256: 121c31c0365b0cd6a341a5ed078414ff1ffa3a1102cfc415f72a53828842c95e
context_sha256: 8883f1fbc5a5f71889cbbed0470ddeb7567bf2962ca30b7ee8e7f0eb8fb22143
generated_at: 2026-12-14T10:34:10.067356+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/logger.ts

## Purpose
Structured logging layer built on winston. It defines the narrow `Logger` port the rest of the codebase depends on, and the redaction pipeline that scrubs credentials and personal data from log records before they reach a transport. It uses relative imports rather than the `@infrastructure` alias because it sits on an import chain (via `scenarios/support/ephemeral-mongo.ts`) that is loaded outside jest's normal module resolution.

## Key elements
- **`LogFields`**: `Record<string, unknown>`, the object form of a log call.
- **`Logger` interface**: the port other tiers use instead of winston. It has `debug`/`info`/`warn`/`error(input: string | LogFields, meta?)` and `log(level, message, meta?)`. The explicit level in `log` lets `audit.ts` pick it per event.
- **`PERSONAL_FIELDS`**: a set built from `redactionRules.personalFields`. It is deliberately kept separate from the credential list in `log-scrub.ts`. Credentials are only ever replaced, while personal fields are hashed by default.
- **`resolvePersonalFieldMode()`**: reads `NODE_LOG_PERSONAL_FIELDS` through `loggingConfig()`. The modes are `hash` (default), `redact` and `plain`.
- **`applyPersonalFieldMode` (internal)**: `plain` returns the value unchanged, `redact` returns `[REDACTED]`, and `hash` returns `correlationDigest(value)`. The doc comment describes this as a keyed HMAC truncated to 12 hex characters, with an `hmac:` prefix.
- **`redactSensitiveFields(input, ancestors?)`**: a recursive walk that returns copies. Sensitive keys become `[REDACTED]`, personal string fields get the mode treatment, and credential shapes in strings are masked. It is exported for unit tests.
- **`redactCredentials(input)`**: the same walk, but personal fields are left alone. It is meant for stores such as the audit row that keep `ip` readable on purpose.
- **`redactWalk` / `redactEntries` (internal)**: the shared walk.
  - Errors are serialised first, because their fields are non-enumerable.
  - Cycles are replaced with `[Circular]`, tracked by the current-path `ancestors` set only.
  - Arrays are handled before objects.
  - A sensitive key wins over a personal one.
- **`maskText` (internal)**: always masks credential shapes. Unless the mode is `plain`, it also masks emails and IPs via `maskMessage`.
- **`identifyingFields` (internal)**: keeps only string or number `code`, `errno`, `syscall` and `status` from an error.
- The error-normalisation function that follows is only partly visible. Its comment says a known data-quoting class (database or SMTP error) keeps only its identifying fields, other errors keep a masked message, and the stack is omitted in production but its top app frame is kept as `frame`.

## Relationships
- **Imports**:
  - `./top-app-frame` supplies the `frame` for errors.
  - `./semantic-names` supplies `toSemanticNames`.
  - `./log-scrub` supplies `isSensitiveKey`, `maskCredentialShapes`, `maskMessage`, `normalizeKey`, `redactionRules` and `scrubError`.
  - `../runtime/config` supplies `isRelaxedEnvironment`, `loggingConfig` and `PERSONAL_FIELD_MODES`.
  - `../security/pseudonymise` supplies `correlationDigest`.
  - `../observability/span-context` supplies `getActiveSpanContext`.
- **Consumers**: the listed `scenarios/*`, `scripts/*`, `k8s/drill.ts` and `docs/.vitepress/theme/MermaidDiagram.vue` neighbors are connected to it in the dependency graph. The visible content doesn't show how each one uses it.
- `scenarios/support/ephemeral-mongo.ts` is the neighbor whose import chain puts this module outside jest's normal module resolution.

## Notes
- Cross-reference: `docs/operate/winston.md#two-log-streams`.
- `hash` is the default so that the private setting is the one that ships.
- An unrecognised `NODE_LOG_PERSONAL_FIELDS` value is refused at boot by the config slice. It does not fall back to a default.
- Redaction returns copies, so live request and domain objects are never mutated.
- Use a relative import for `./top-app-frame` here. An alias resolves at `tsc`/`eslint` time but fails at jest's globalSetup runtime.
