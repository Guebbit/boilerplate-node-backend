---
source: tests/cross-cutting/env-booleans-conformance.test.ts
source_sha256: dd0f4885d60594c4b2ad1c71ad0febd9cc39a8973fe2a6b97265039eebcf676f
context_sha256: ea7bf0ff80c6c785616ea009e2b26e6bd7a6ed769d236865b5ad4107bdc09b98
generated_at: 2026-12-14T12:56:09.061342+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/env-booleans-conformance.test.ts

## Purpose
A conformance test that runs the shared case file `shared/cases/env-booleans.cases.yaml` against the TypeScript `parseBooleanWord`. The PHP twin's boolean parsing must answer the same cases identically, so both implementations agree on which words read as on, off, or not a boolean.

## Key elements
- `wordCase`: a zod schema extending `caseBase` with `word` (string) and `expect` (a boolean or the literal `'invalid'`).
- `describeCases('env-booleans', wordCase, ...)`: registers one test per case. Each test asserts that `parseBooleanWord(one.word) ?? 'invalid'` equals `one.expect`.

## Relationships
- `src/infrastructure/config/fields.ts`: provides `parseBooleanWord`, the function under test.
- `tests/support/cases.ts`: provides `caseBase` and `describeCases`, imported through the `@tests/cases` alias. They define the shared case shape and the runner that loads and iterates the cases.

## Notes
- A nullish result from `parseBooleanWord` (the `??` branch) is treated as `'invalid'`. So "not a boolean" must come back as `null` or `undefined`, not as `false`.
- The cases live in the shared YAML file, not in this test. To change behavior, edit that file so the PHP side stays in sync.
