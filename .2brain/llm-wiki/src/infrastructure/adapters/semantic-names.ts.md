---
source: src/infrastructure/adapters/semantic-names.ts
source_sha256: 19bed8abd7bdf4330938ebc392511e4d9fadb3b4608b3fddce3b70944e8adc7f
context_sha256: fad688512892766cfda1dcb085564aa8d4de2d3195360ae813af6f672af37c20
generated_at: 2026-12-14T10:36:17.847324+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/semantic-names.ts

## Purpose
Renames the camelCase fields that code logs (`actorUserId`, `statusCode`) to OpenTelemetry semantic-convention names (`user.id`, `http.response.status_code`) on the emitted log line. Dashboards and alerts written against the standard therefore work on Loki, a SIEM or any other collector without translation.

## Key elements
- **`SEMANTIC_LOG_NAMES`**: exported read-only map of field name in code to name on the log line. It is re-exported from `semanticLogNameData`, imported from `./semantic-log-names.generated`, and the source table is `shared/rules/semantic-log-names.yaml`. Standard OTel names are used where they exist, and `app.*` where they don't. `traceId` and `spanId` map to top-level `trace_id` and `span_id`.
- **`toSemanticNames(record)`**: exported function that returns a new record with renamed keys and untouched values. It handles three cases:
  - `error` (when not `undefined`) is expanded into `exception.*` attributes.
  - `actorRole` becomes `user.roles` as a one-element array.
  - Every other key is looked up in `SEMANTIC_LOG_NAMES`, falling back to the original key.
- **`exceptionAttributes(error)`**: internal helper that converts a logged error into attributes.
  - A non-plain-object value becomes `exception.message` via `String(...)`.
  - For an object, `name` becomes `exception.type`, `message` becomes `exception.message`, `stack` becomes `exception.stacktrace`, and `cause` becomes `exception.cause`.
  - A plain-object `frame` becomes `code.filepath`, `code.lineno` and, when present, `code.function`.
  - Any remaining properties are grouped under `exception.details`.

## Relationships
- Imports `isPlainObject` from `../object-guards` to decide whether a logged error value is a plain object.
- `logger.ts` is the adjacent logger adapter. The header notes that it sits on jest's `globalSetup` import chain, which is why this file uses relative imports only. The logger's use of this module is not shown in this file.
- `tests/unit/infrastructure/adapters/semantic-names.test.ts` is the unit test for this module.

## Notes
- The rename applies to the top level only. Nested objects such as `metadata` and `error.cause` are left as the call site shaped them.
- The `toSemanticNames` doc comment says a field is left alone when its target name is already taken. The loop body does not visibly check for this, and later keys overwrite earlier ones with the same target.
- `toSemanticNames` expects a record that has already been redacted.
- Only relative imports are allowed here, because of the jest `globalSetup` chain through `logger.ts`.
- Further documentation is at `docs/operate/winston.md#field-names-in-the-log-line`.
