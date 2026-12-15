---
source: tests/support/cases.ts
generated_at: 2026-12-14T13:23:45.007444+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/cases.ts

## Purpose
A test harness that runs language-neutral "cases" YAML files (input -> expected output) against this backend. The same files are run by the PHP twin against its own implementation, so logic that must stay as code still gives the same answers in both backends. A test supplies a schema and a `run` function. The harness loads the YAML, validates it, and registers one test per case.

## Key elements
- `caseBase`: a strict Zod object, `{ name: string (min 1) }`. Every case schema should extend it. Because it is strict, a typo'd or unknown key in a cases file is rejected instead of dropped. A dropped key would silently disable that check in both backends.
- `describeCases(file, caseSchema, run)`: the only function it exports for running cases.
  - `file` is `<topic>` for `shared/cases/<topic>.cases.yaml`. It is `<module>/<topic>` for `src/modules/<module>/cases/<topic>.cases.yaml`. The `<topic>` argument is passed without its cases-file suffix (`.cases.yaml` is appended by the harness).
  - It reads and parses the YAML. It then validates the document against `{ cases: z.array(caseSchema) }`, also strict.
  - Inside `describe("shared cases: <file>")`, it registers one `it` per case through `it.each`, titled with the case's `name`. Each test awaits `run(one)`, which may be sync or async. `run` fails the test by throwing or by a failed `expect`.
- `CASES_DIRECTORY` and `MODULES_DIRECTORY` (module-private): repo-root `shared/cases/` and `src/modules/`, resolved relative to `__dirname`.

## Relationships
- Imported by the conformance tests in `tests/cross-cutting/` (crypto, env-booleans, log-redaction, money, normalize-email, outbox-backoff, permission-model-version, rate-limit-keys, request-headers, security-headers, ssrf). Each one pairs a cases file with its own case schema and assertion.
- Also used by the module-level tests `src/modules/account/tests/unit/code-normalization-conformance.test.ts` and `src/modules/users/tests/unit/password-hash-conformance.test.ts`. These use the `<module>/<topic>` form to read each module's own `cases/` folder.
- `tests/unit/support/cases.test.ts` tests the harness itself.
- The YAML files it reads are shared with the PHP backend.

## Notes
- An empty or missing `cases` list fails loudly. Zod parses each case strictly, and `it.each` throws on an empty table.
- Parse and validation errors are thrown when `describeCases` is called, while the test file is being collected. They are not reported as per-case failures.
- It uses the global `describe` and `it`, so it must run under a test runner that provides them. It does not import them.
- Path resolution assumes the file stays two levels below the repo root (`tests/support/`).
