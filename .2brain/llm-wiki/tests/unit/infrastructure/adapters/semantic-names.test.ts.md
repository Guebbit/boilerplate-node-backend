---
source: tests/unit/infrastructure/adapters/semantic-names.test.ts
source_sha256: a7b083c5bbecaac4db73aa6621258ea01daee35a22dc6925a6b50a794ca6f481
context_sha256: b4285aaf7a3be46eb37922c15ebe63f53da9391c87a1470193b77effcb69bbb2
generated_at: 2026-12-14T13:44:07.844315+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/semantic-names.test.ts

## Purpose
Unit tests for `semantic-names.ts`, which renames the field names application code logs to OpenTelemetry semantic-convention names. The file also checks that the rename is wired into the real console/transport format, and that it runs after redaction.

## Key elements
- **`describe('toSemanticNames')`** covers the pure rename function:
  - Every key in `SEMANTIC_LOG_NAMES` is renamed and its value kept, with no fields added or dropped.
  - Fields with no mapping (`level`, `message`, `rung`) pass through unchanged.
  - `actorRole` becomes `user.roles` as a one-entry list (`{ 'user.roles': ['admin'] }`).
  - A serialised `error` object is spread into `exception.type`, `exception.message`, `exception.stacktrace` and `exception.cause`. Any extra fields, such as `code`, go under `exception.details`.
  - A bare error string becomes `exception.message`.
  - Nested objects are not opened. The `metadata` object is returned by reference (`toBe`), so `actorUserId` inside it keeps its name.
- **`describe('the transport format applies the rename')`** is an integration-style test:
  - It sets `NODE_ENV=production` and `NODE_LOG_PERSONAL_FIELDS=redact` through `setEnvironment`.
  - It runs `resolveConsoleFormat().transform(...)` on an audit-shaped record. The record has `actorUserId`, `ip`, `userAgent`, `traceId`, `statusCode`, `service` and an `Error`.
  - It parses the rendered JSON from the Winston `Symbol.for('message')` slot.
  - It asserts the semantic names: `service.name`, `user.id`, `client.address`, `user_agent.original`, `trace_id`, `http.response.status_code`, `exception.type` and `exception.message`.
  - It asserts that `actorUserId` and `ip` no longer appear.

## Relationships
- `src/infrastructure/adapters/semantic-names.ts` supplies `SEMANTIC_LOG_NAMES` and `toSemanticNames`, the code under test.
- `src/infrastructure/adapters/logger.ts` supplies `resolveConsoleFormat`, the real format pipeline in which the rename is applied.
- `tests/support/environment.ts` supplies `setEnvironment`, imported as `@tests/environment`. It sets the env vars that select production and redaction behaviour.

## Notes
- The test expects `client.address` to be `[REDACTED]`. A comment in the test explains that redaction must run before the rename. If the rename ran first, `ip` would already be `client.address` and redaction keyed on `ip` would miss it.
- The first test builds its input from `SEMANTIC_LOG_NAMES` itself. A new mapping is therefore covered automatically, as long as it is a plain one-to-one rename.
