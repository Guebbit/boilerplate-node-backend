---
source: tests/cross-cutting/env-booleans-conformance.test.ts
source_sha256: dd0f4885d60594c4b2ad1c71ad0febd9cc39a8973fe2a6b97265039eebcf676f
context_sha256: ea7bf0ff80c6c785616ea009e2b26e6bd7a6ed769d236865b5ad4107bdc09b98
generated_at: 2026-12-14T08:29:01.543450+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/env-booleans-conformance.test.ts

## Purpose
A conformance test that runs the shared case file `shared/cases/env-booleans.cases.yaml` against `parseBooleanWord`. The same cases must be answered identically by the PHP twin's boolean parsing, so this file keeps the TypeScript implementation aligned with it.

## Key elements
- `wordCase`: a zod schema extending `caseBase`. It adds `word` (a string) and `expect`, which is either a boolean or the literal `'invalid'`.
- `describeCases('env-booleans', wordCase, ...)`: registers one test per case in the `env-booleans` suite. Each test asserts that `parseBooleanWord(one.word) ?? 'invalid'` equals `one.expect`.

## Relationships
- `src/infrastructure/config/fields.ts`: provides `parseBooleanWord`, the function under test.
- `tests/support/cases.ts`: imported as `@tests/cases`. It provides `caseBase` (the base schema) and `describeCases` (the helper that runs the cases for a named suite).

## Notes
- `parseBooleanWord` is evidently expected to return a nullish value for words that aren't booleans. The test maps that to the `'invalid'` marker with `??`.
- The case data lives in the shared YAML file, not in this test. To change the expected behavior, edit the YAML so the PHP side sees the change too.
