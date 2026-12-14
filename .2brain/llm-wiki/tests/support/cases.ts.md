---
source: tests/support/cases.ts
source_sha256: 09829bf1cac67de398040bd8ecc0b58d7c50d03bf6b248613eae2528b6169790
context_sha256: a9573eb9bf73d485ae60524dc08d747660b5a8634adfe0c016332c838959c8ef
generated_at: 2026-12-14T08:45:45.810227+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/cases.ts

## Purpose

The "cases harness" for tests. It loads a YAML file of input → expected-output cases and registers one Jest/Vitest-style `it` per case. The cases files hold logic that must give the same answer in this backend and in its PHP twin. Both backends run the same file against their own implementation.

## Key elements

- `caseBase` – strict Zod object `{ name: string (min 1) }`. Every case schema should build on it. Being strict, a typo'd or unknown key in a cases file is rejected instead of silently dropped.
- `describeCases(file, caseSchema, run)` – the only entry point.
  - `file` is `<topic>` for `shared/cases/<topic>.cases.yaml`, or `<module>/<topic>` for `src/modules/<module>/cases/<topic>.cases.yaml`.
  - `caseSchema` is the Zod schema for one case.
  - `run(one)` asserts one case. It may be async and should throw (or fail an `expect`) when this backend disagrees.
  - It reads and parses the YAML, validates the top level as strict `{ cases: [...] }`, then registers `describe('shared cases: <file>')` with `it.each` over the cases, titled by `name`.
- `CASES_DIRECTORY` and `MODULES_DIRECTORY` (module-private) – repo-root `shared/cases/` and `src/modules/`, resolved relative to `__dirname`.

## Relationships

- The cross-cutting conformance tests call `describeCases` with their own case schemas and `run` callbacks. These are `tests/cross-cutting/` tests for crypto, env-booleans, log-redaction, money, normalize-email, outbox-backoff, permission-model-version, rate-limit-keys, request-headers, security-headers and ssrf.
- `tests/unit/support/cases.test.ts` tests the harness itself.

## Notes

- The file reads synchronously (`readFileSync`) when `describeCases` is called, at test-collection time. A missing or malformed file, or a case that fails the schema, therefore throws during collection.
- A cases file with no cases fails loudly. Each case is parsed strictly, and `it.each` throws on an empty table.
- `file` is split at the first `/` only. The part before it is the module name, and the rest is the topic.
- `describe`, `it` and `expect` are used as globals and are not imported.
- Background is in `docs/understand/shared-rules.md#_6-·-adding-a-case`.
