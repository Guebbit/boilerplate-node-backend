---
source: src/infrastructure/config/shared-rules/load.ts
source_sha256: 2e2c6fbf558cc1a3e995510a8a6dc333b28043284661c310999ba4df9c939f3e
context_sha256: 363cd48b167d19f21f3711a60e391f6f73d15de2fd84e97bdc92b1b014611fae
generated_at: 2026-12-29T05:17:07.017883+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/load.ts

## Purpose
Loads rule tables shared by both backends from YAML files under the repo-root `shared/` directory. Each file is parsed and validated against a Zod schema once, at boot, so a malformed file fails startup instead of a request.

## Key elements
- `SHARED_DIRECTORY` (private const): the repo-root `shared/` folder, resolved from `__dirname` with `path.join`. It uses `__dirname` rather than `import.meta.url`, for the same reason as `LOCALES_DIRECTORY` in `i18n/catalog.ts`.
- `SharedRulesFolder` (type): `'rules' | 'scenarios'`. These are the folders under `shared/` that hold schema-checked YAML.
- `loadSharedRules<T>(name, schema, folder = 'rules')`:
  - Reads `shared/<folder>/<name>.yaml` synchronously and parses it with `yaml`.
  - Validates the result with `schema.safeParse`.
  - Returns the typed data, with `T` coming from the schema's `z.infer`.
  - On a schema mismatch, throws an `Error` that names the file and includes `z.prettifyError` output with every issue found.

## Relationships
- `src/infrastructure/adapters/log-scrub.ts`: the module header says the logger reads its redaction lists through this loader. That is why the file is constrained to relative imports.
- `src/infrastructure/http/frontend-link.ts`: it is a graph neighbor of this file. The file itself shows no interaction with it.

## Notes
- **Relative imports only.** The logger is on jest's `globalSetup` import chain, which runs outside path-alias resolution. Do not add aliased imports here.
- **Fail-fast.** Reads are synchronous, and both the schema error and the YAML syntax error throw. The `yaml` parser's error names the line. Call this at boot or module load, not per request.
- **Literal unions are not loaded.** Data that types a literal union is not read from YAML at runtime. It is generated into a committed `as const` file (see `generate-spec.ts`).
- More detail is in `docs/understand/shared-rules.md`, section "how it loads".
