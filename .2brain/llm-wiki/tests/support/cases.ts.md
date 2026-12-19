---
source: tests/support/cases.ts
generated_at: 2026-12-19T06:31:55.002697+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/cases.ts

## Purpose
Test harness that runs a shared "cases" YAML file (input -> expected output) against this backend. The cases cover logic that must stay as code but must give the same answers in both backends. The PHP twin runs the same YAML files against its own implementation. A case file lives either in the repo-root `shared/cases/<name>.cases.yaml` or in a module's `src/modules/<module>/cases/<topic>.cases.yaml`.

## Key elements
- `caseBase` is a strict Zod object, `{ name: string (min 1) }`. Each case schema is built on it. Being strict, it rejects unknown or misspelled keys. Otherwise a typo would silently turn off a check in both backends.
- `describeCases(file, caseSchema, run)` is the main export.
  - `file` is `<topic>` for a shared file, or `<module>/<topic>` for a module's file. It is given without the cases-file suffix (`.cases.yaml`, appended by the harness).
  - It reads and parses the YAML, then validates it with `z.strictObject({ cases: z.array(caseSchema) })`.
  - It registers `describe("shared cases: <file>")` with one `it.each` test per case, titled by the case's `name`.
  - `run(one)` asserts a single case. It may be async, and it throws or fails an `expect` when this backend disagrees.

## Relationships
- It is used by the conformance tests in `tests/cross-cutting/` for crypto, env-booleans, log-redaction, money, normalize-email, outbox-backoff, permission-model-version, rate-limit-keys, request-headers, security-headers and ssrf.
- It is also used by two module-level tests: `src/modules/account/tests/unit/code-normalization-conformance.test.ts` and `src/modules/users/tests/unit/password-hash-conformance.test.ts`.
- `tests/unit/support/cases.test.ts` tests the harness itself.
- It reads YAML from `shared/cases/` and `src/modules/*/cases/`, resolved relative to `__dirname`.

## Notes
- The path split is on the first `/` in `file`. No slash means `shared/cases/`. With a slash, the part before it is the module name and the rest is the topic.
- An empty cases file fails loudly. `it.each` throws on an empty table.
- The harness relies on the test runner's global `describe` and `it`. It does not import them.
- The file is read synchronously with `readFileSync` when `describeCases` is called, so a missing or malformed YAML file fails at collection time.
- See `docs/understand/shared-rules.md#_6-·-adding-a-case` for how to add a case.
