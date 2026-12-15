---
source: src/modules/account/tests/unit/code-normalization-conformance.test.ts
source_sha256: dcd1670b44cedd68be47f7821a77ff2ac872ae6afd852e99ec5e9c812e0e15c7
context_sha256: 5f14f418126a5fb6286d1ff4f79fb9a1281db24b6249789f58ca28b1f7b97c3c
generated_at: 2026-12-14T11:38:33.052513+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/code-normalization-conformance.test.ts

## Purpose
A conformance test that runs the shared case file `src/modules/account/cases/code-normalization.cases.yaml` against `cleanTypedCode`. The same cases must produce identical results in the PHP twin's code fields, so this test keeps the TypeScript and PHP normalization behavior in agreement.

## Key elements
- `codeCase`: a zod schema that extends `caseBase` with `code` (the code as typed) and `cleaned` (what the doors compare).
- `describeCases('account/code-normalization', codeCase, ...)`: registers one test per case. Each test asserts that `cleanTypedCode(one.code)` equals `one.cleaned`.

## Relationships
- `src/modules/account/two-factor/index.ts`: exports `cleanTypedCode`, imported through the `@modules/account/two-factor` alias. This is the function under test.
- `src/modules/account/two-factor/typed-code.ts`: this file is a graph neighbor. The test doesn't import it directly, so the `cleanTypedCode` implementation presumably lives there and is re-exported through `index.ts`.
- `tests/support/cases.ts`: provides `caseBase` and `describeCases`, imported through the `@tests/cases` alias. The case-loading and test-registration mechanics are in this helper, not in this file.

## Notes
- The test body holds no expected values. They come from the YAML cases, so changing the behavior means editing that file. The PHP implementation must satisfy the same file.
- The cases are named `account/code-normalization`. This name is how `describeCases` is given its identifier, but this file doesn't show how the identifier maps to the YAML path.
