---
source: src/infrastructure/adapters/logger.ts
source_sha256: 86c3d302af0b7d8878951db10c9e7e0375e7bb1630d29c02df69833a1dfb57bc
context_sha256: cb30263d00a9787a6b875b33dd974a46c3486a38d7a13ca485d8aeed2bf2d491
generated_at: 2026-12-29T05:15:34.777708+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/logger.ts

## Purpose
Structured logging for the codebase. It defines a narrow `Logger` port, so other tiers don't depend on winston directly. It also holds the redaction logic that scrubs credentials and personal data from log records before they reach a transport. The file is built on winston formats and transports.

## Key elements
- **`LogFields`**: type alias for `Record<string, unknown>`, the object form of a log call.
- **`Logger`** (interface): the port with `debug`, `info`, `warn` and `error` (each taking a string or a fields object, plus optional `meta`) and `log(level, message, meta?)`. The explicit level in `log` is picked per event by `audit.ts`.
- **`PERSONAL_FIELDS`**: a `Set` built from `redactionRules.personalFields`. It is deliberately separate from the credential list in `log-scrub.ts`, because credentials are replaced and never hashed-and-kept.
- **`resolvePersonalFieldMode()`**: returns `loggingConfig().NODE_LOG_PERSONAL_FIELDS`. The modes are `hash` (default), `redact` and `plain`.
- **`redactSensitiveFields(input)`**: recursively copies a value. Sensitive keys become `[REDACTED]`, personal fields get the mode treatment, and credential-shaped strings are masked.
- **`redactCredentials(input)`**: the same walk without the personal-field scrubbing. It suits stores that keep fields like `ip` readable but must never hold secrets.
- **Internal helpers**:
  - `redactWalk` is the shared recursive walk.
  - `redactError` serialises and walks `Error` objects, including their `cause`.
  - `redactEntries` handles one object's keys.
  - `maskText` masks message text: credential shapes always, plus email and IP addresses unless the mode is `plain`.
  - `identifyingFields` restores an error's `code`, `errno`, `syscall` and `status`. It is partly cut off in the visible content.
- Imports for the rest of the pipeline suggest it also wires winston formats and transports. That part isn't visible here.

## Relationships
- **Depends on**:
  - `./log-scrub`: `REDACTED`, key and shape masking, `personalFieldStandIn`, `redactionRules`, `scrubError`.
  - `./top-app-frame`.
  - `./semantic-names`.
  - `../runtime/config`: `loggingConfig`, `isRelaxedEnvironment`, `PERSONAL_FIELD_MODES`.
  - `../observability/span-context`: `getActiveSpanContext`.
  - `winston`, `@guebbit/js-toolkit` (`extractErrorMessage`) and `node:os` (`hostname`).
- **Consumers**: the graph neighbors are the files that use this logger.
  - Scripts: `scripts/run-script.ts` and the `contracts`, `db`, `ops` and `testing` scripts.
  - App code: `src/app.ts`, `src/app/error-handling.ts`, `src/app/jobs.ts`, `src/app/worker-process.ts` and `src/app/workers.ts`.
- `audit.ts` calls `logger.log(level, ...)`, according to the `Logger` doc comment.

## Notes
- **Relative imports**: the file uses relative imports instead of the `@infrastructure` alias. It sits on `global-setup.ts`'s import chain, which loads outside jest's module resolution, and an alias would fail at jest's globalSetup runtime.
- **No mutation**: redaction returns copies and never mutates the input, because callers pass live request and domain objects.
- **Circular references**: the walk tracks only the current path (`ancestors`), so a shared but non-circular object is not marked `[Circular]`. A real cycle yields `[Circular]`.
- **Errors**: `Error` fields are non-enumerable, so errors are serialised before the walk. Otherwise they would come out as `{}`.
- **Strict precedence**: a sensitive key always wins over a personal one.
- **Typo handling**: an unrecognised `NODE_LOG_PERSONAL_FIELDS` value is refused at boot, with no fallback.
- **Error text masking**: in log lines, a `cause` and anything under an `error` key are masked with `maskText`, so addresses are removed as well.
