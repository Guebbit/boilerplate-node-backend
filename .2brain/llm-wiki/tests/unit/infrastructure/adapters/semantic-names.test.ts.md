---
source: tests/unit/infrastructure/adapters/semantic-names.test.ts
source_sha256: a7b083c5bbecaac4db73aa6621258ea01daee35a22dc6925a6b50a794ca6f481
context_sha256: b4285aaf7a3be46eb37922c15ebe63f53da9391c87a1470193b77effcb69bbb2
generated_at: 2026-12-14T09:01:43.939408+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/semantic-names.test.ts

## Purpose
Unit tests for `src/infrastructure/adapters/semantic-names.ts`, which renames the field names application code writes into the OpenTelemetry semantic-convention names that appear on a log line. The file also checks that the rename is wired into the real console transport format, in the correct order relative to redaction.

## Key elements
- **`describe('toSemanticNames')`**: pure-function tests of the rename:
  - Every key in `SEMANTIC_LOG_NAMES` is renamed to its mapped name and keeps its value, with no fields added or dropped.
  - Fields with no mapping (`level`, `message`, `rung`) pass through unchanged.
  - `actorRole` becomes `user.roles` as a one-entry array (`{ 'user.roles': ['admin'] }`).
  - A serialised `error` object is spread into `exception.type`, `exception.message`, `exception.stacktrace`, `exception.cause`, and `exception.details`. Extra properties such as `code` go into `exception.details`.
  - A bare `error` string becomes `exception.message` only.
  - Nested objects are not opened: `metadata` is returned as the same reference, so `actorUserId` inside it is not renamed.
- **`describe('the transport format applies the rename')`**: an end-to-end test.
  - It sets `NODE_ENV=production` and `NODE_LOG_PERSONAL_FIELDS=redact`.
  - It runs a log record through `resolveConsoleFormat().transform(...)`.
  - It parses the JSON that Winston stores under `Symbol.for('message')`.
  - It asserts the semantic names: `service.name`, `user.id`, `client.address`, `user_agent.original`, `trace_id`, `http.response.status_code`, `exception.type`, and `exception.message`.
  - It asserts that `actorUserId` and `ip` are absent from the output.

## Relationships
- `semantic-names.ts`: provides `SEMANTIC_LOG_NAMES` (the mapping table, which also drives the first test) and `toSemanticNames` (the function under test).
- `logger.ts`: provides `resolveConsoleFormat`, the real transport format whose output is checked in the second block.
- `tests/support/environment.ts`: provides `setEnvironment`, used to set the env vars for the format test. The test imports it as `@tests/environment`.

## Notes
- The format test checks ordering. Redaction runs on the code-side name `ip` before the rename, so `client.address` is `'[REDACTED]'`. Renaming first would have missed it.
- The first test builds its input from `SEMANTIC_LOG_NAMES` itself, so new mappings are covered without editing the test. Entries whose rename is more than a plain key swap (such as the `actorRole` list or the `error` spread) need their own cases.
