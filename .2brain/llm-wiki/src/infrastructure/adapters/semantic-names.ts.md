---
source: src/infrastructure/adapters/semantic-names.ts
source_sha256: 19bed8abd7bdf4330938ebc392511e4d9fadb3b4608b3fddce3b70944e8adc7f
context_sha256: fad688512892766cfda1dcb085564aa8d4de2d3195360ae813af6f672af37c20
generated_at: 2026-12-14T07:45:43.600687+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/semantic-names.ts

## Purpose
Renames the camelCase fields that code logs (`actorUserId`, `statusCode`) to OpenTelemetry semantic-convention names (`user.id`, `http.response.status_code`) just before the line is written. Collectors such as Loki or a SIEM then see standard names, so dashboards and alerts written against the standard work unchanged. Fields with no standard name go under an `app.*` namespace.

## Key elements
- `SEMANTIC_LOG_NAMES` — read-only map from code field name to log-line name. It is re-exported from `semanticLogNameData` in `./semantic-log-names.generated`. Per the doc comment, the table lives in `shared/rules/semantic-log-names.yaml`.
- `toSemanticNames(record)` — returns a new record with field names replaced and values untouched. It works on the top level only. Special cases:
  - `error` (when not `undefined`) is expanded through `exceptionAttributes`.
  - `actorRole` becomes `user.roles` as a one-element array.
  - Any other key is looked up in `SEMANTIC_LOG_NAMES` and falls back to its own name.
- `exceptionAttributes(error)` — module-private. It maps an `error` value to `exception.*` attributes:
  - A non-object value becomes `exception.message` via `String(...)`.
  - For an object, `name` becomes `exception.type`, `message` becomes `exception.message`, `stack` becomes `exception.stacktrace`, and `cause` becomes `exception.cause`.
  - A `frame` object becomes `code.filepath`, `code.lineno` and, if present, `code.function`.
  - Any remaining properties are collected under `exception.details`.

## Relationships
- Imports `isPlainObject` from `src/infrastructure/object-guards.ts` to detect object-shaped `error` and `frame` values.
- Sits alongside `src/infrastructure/adapters/logger.ts`, the sibling adapter that writes the log line. The input is described as "the record after redaction", so this step runs after redaction.
- `tests/unit/infrastructure/adapters/semantic-names.test.ts` is the unit test for this module.

## Notes
- Imports must stay relative: `logger.ts` is on jest's `globalSetup` import chain, so path aliases are avoided.
- Only the top level is renamed. Nested objects such as `metadata` and `error.cause` keep the call site's own shape.
- A field is left alone when its target name is already taken. The visible loop does not check this itself, so it presumably comes from the generated table. Verify before relying on it.
- `traceId` and `spanId` map to `trace_id` and `span_id`, matching the OpenTelemetry Logs Data Model and `@opentelemetry/instrumentation-winston`. Grafana's Loki-to-Tempo link reads `trace_id`.
- Custom attributes use `app.*` rather than a standard namespace, as the OpenTelemetry spec asks.
- Further documentation: `docs/operate/winston.md#field-names-in-the-log-line`.
