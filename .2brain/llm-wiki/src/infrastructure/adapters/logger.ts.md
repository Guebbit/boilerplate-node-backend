---
source: src/infrastructure/adapters/logger.ts
source_sha256: 86c3d302af0b7d8878951db10c9e7e0375e7bb1630d29c02df69833a1dfb57bc
context_sha256: 08a32669698b4b305d681c5f42fef4f3ccb3d5efb4cbdc005bc467a7efa6fa20
generated_at: 2026-12-29T06:02:53.631581+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/logger.ts

## Purpose
Structured logging built on Winston. It defines the `Logger` port that the rest of the codebase depends on, so no other tier imports Winston directly. It also holds the redaction logic that strips credentials and handles personal data before a log record reaches a transport. The module doc references the "two log streams" design in `docs/operate/winston.md`.

## Key elements
- **`LogFields`** is a type alias for `Record<string, unknown>`, the object form of a log call.
- **`Logger`** is the narrow interface of calls this codebase makes. It has `debug`, `info`, `warn` and `error`, each taking a string or `LogFields` plus optional `meta`. It also has `log(level, message, meta?)`, where the caller picks the level (`audit.ts` does this per event).
- **`PERSONAL_FIELDS`** is a `Set` built from `redactionRules.personalFields`. It is kept separate from the credential list (`SENSITIVE_FIELDS` in `log-scrub.ts`) on purpose.
- **`resolvePersonalFieldMode()`** returns `loggingConfig().NODE_LOG_PERSONAL_FIELDS`. The modes are `hash` (the default), `redact` and `plain`.
- **`redactSensitiveFields(input)`** returns a redacted copy of the input. It replaces sensitive keys with `[REDACTED]`, applies the personal-field mode, and masks credential shapes in strings.
- **`redactCredentials(input)`** does the same walk but leaves personal fields alone. It suits stores such as the audit row that keep `ip` readable but must never hold secrets.
- **Internal helpers:**
  - `redactWalk` is the recursive walk.
  - `redactEntries` handles one object's entries.
  - `redactError` serialises and walks an `Error`, including its `cause`.
  - `maskText` masks message text. It always masks credential shapes, and masks email and IP addresses unless the mode is `plain`.
  - `identifyingFields` restores `code`, `errno`, `syscall` and `status` on serialised errors.
- The rest of the file is not shown in the excerpt. The imports (`winston`, `topAppFrame`, `toSemanticNames`, `getActiveSpanContext`, `hostname`) suggest the Winston format and transport setup lives there.

## Relationships
- **Scrubbing helpers** come from `./log-scrub` (`REDACTED`, `isSensitiveKey`, `maskCredentialShapes`, `maskMessage`, `normalizeKey`, `personalFieldStandIn`, `redactionRules`, `scrubError`).
- **Other imports:**
  - `../runtime/config` supplies `loggingConfig`, `isRelaxedEnvironment` and `PERSONAL_FIELD_MODES`.
  - `./top-app-frame`, `./semantic-names` and `../observability/span-context` are also imported.
  - `@guebbit/js-toolkit` supplies `extractErrorMessage`.
- **Graph neighbors:** the entry points and app wiring (`src/app.ts`, `src/app/error-handling.ts`, `src/app/jobs.ts`, `src/app/worker-process.ts`) are neighbors, as are the scripts under `scripts/` (`contracts`, `db`, `ops`, `testing`, and `run-script.ts`). These are the consumers, and they log through this module.

## Notes
- **Copies, not mutation.** Redaction returns copies, because callers often pass live request or domain objects.
- **Cycles and errors.** Cycles are replaced with `[Circular]`, and only the current path counts, so a shared object reached by two routes is not treated as circular. `Error` fields are non-enumerable, so errors are serialised before being walked, wherever they are nested.
- **Precedence.** Credential keys win over personal-field handling. Personal-field handling only applies when the value is a string. Nested objects under such keys are still walked.
- **Error text.** In log lines, strings under an error's `cause` and under an `error` key also get addresses masked, like a message does.
- **Config.** An unrecognised `NODE_LOG_PERSONAL_FIELDS` value is refused at boot by the config slice. It does not fall back to a default.
- **Relative import.** `./top-app-frame` is imported relatively rather than through the `@infrastructure` alias. This file sits on `global-setup.ts`'s import chain, which runs outside jest's module resolution.
