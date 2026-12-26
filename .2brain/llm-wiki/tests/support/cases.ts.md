---
source: tests/support/cases.ts
source_sha256: 09829bf1cac67de398040bd8ecc0b58d7c50d03bf6b248613eae2528b6169790
context_sha256: d3b7d43676c36c8b8e5d66464a3d7eb50d8bd30016ab415dd5adc20451dc57c1
generated_at: 2026-12-25T00:50:44.944364+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/cases.ts

## Purpose
Test harness that runs a shared "cases" YAML file (input -> expected output) against this backend. It exists so logic that must stay as code still answers identically in both backends: the PHP twin runs the same YAML files against its own implementation. Each case becomes one Vitest/Jest-style `it`.

## Key elements
- `caseBase` — strict Zod object `{ name: string (non-empty) }`. Every case schema should be built on it. Because it is strict, a typo'd or unknown key is rejected instead of silently dropped, which would switch off that check in both backends.
- `describeCases(file, caseSchema, run)` — the main export.
  - `file` is `<topic>` (reads `shared/cases/<topic>.cases.yaml`) or `<module>/<topic>` (reads `src/modules/<module>/cases/<topic>.cases.yaml`). It is given without the cases-file suffix (`.cases.yaml`).
  - It reads and parses the YAML, then validates the document as a strict `{ cases: caseSchema[] }`.
  - It registers `describe('shared cases: <file>')` with one `it.each` entry per case, titled by `case.name`.
  - `run(one)` asserts one case and may be async. It must throw or fail an `expect` when this backend disagrees.
- `CASES_DIRECTORY` and `MODULES_DIRECTORY` — private constants for the repo-root `shared/cases/` and `src/modules/` paths. They are resolved from `__dirname`.

## Relationships
- Used by the conformance tests in `tests/cross-cutting/`, which load shared cases:
  - `tests/cross-cutting/crypto-conformance.test.ts`
  - `tests/cross-cutting/env-booleans-conformance.test.ts`
  - `tests/cross-cutting/log-redaction-conformance.test.ts`
  - `tests/cross-cutting/money-conformance.test.ts`
  - `tests/cross-cutting/normalize-email-conformance.test.ts`
  - `tests/cross-cutting/outbox-backoff-conformance.test.ts`
  - `tests/cross-cutting/permission-model-version-conformance.test.ts`
  - `tests/cross-cutting/rate-limit-keys-conformance.test.ts`
  - `tests/cross-cutting/request-headers-conformance.test.ts`
  - `tests/cross-cutting/security-headers-conformance.test.ts`
  - `tests/cross-cutting/ssrf-conformance.test.ts`
- Used by the module-level conformance tests `src/modules/account/tests/unit/code-normalization-conformance.test.ts` and `src/modules/users/tests/unit/password-hash-conformance.test.ts`. These use the `<module>/<topic>` form to read that module's own `cases/` folder.
- `tests/unit/support/cases.test.ts` is the unit test for this harness.

## Notes
- Empty case files fail without any extra check. Zod parses each case strictly, and `it.each` throws on an empty table.
- Parsing and validation run at registration time (when `describeCases` is called), not inside a test. A missing file or bad schema fails when the test file loads.
- The harness depends on the global `describe` and `it`, which are not imported.
- `file` is split at the first `/` only. Everything after it is treated as the topic name.
- Further guidance is in `docs/understand/shared-rules.md`, under "adding a case".
