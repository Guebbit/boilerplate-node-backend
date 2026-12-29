---
source: src/infrastructure/config/shared-rules/load.ts
source_sha256: 2e2c6fbf558cc1a3e995510a8a6dc333b28043284661c310999ba4df9c939f3e
context_sha256: 363cd48b167d19f21f3711a60e391f6f73d15de2fd84e97bdc92b1b014611fae
generated_at: 2026-12-29T06:04:53.744850+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/load.ts

## Purpose
Loads a rule table shared by both backends from `shared/rules/<name>.yaml` (or `shared/scenarios/`). The YAML is parsed and checked against a Zod schema once at boot, so a malformed file fails startup instead of a request.

## Key elements
- **`loadSharedRules<T>(name, schema, folder = 'rules')`**: reads `shared/<folder>/<name>.yaml` synchronously and parses it with `yaml`. It validates the result with `schema.safeParse` and returns the typed data. On a schema mismatch it throws an `Error` that names the file and lists every issue, formatted with `z.prettifyError`. YAML syntax errors are thrown by `yaml`'s `parse`, which names the line.
- **`SharedRulesFolder`**: the type `'rules' | 'scenarios'`, which lists the folders under `shared/` that can hold schema-checked YAML.
- **`SHARED_DIRECTORY`** (private): the repo-root `shared/` directory, resolved from `__dirname`.

## Relationships
- `src/infrastructure/adapters/log-scrub.ts`: the module comment says the logger reads its redaction lists through this loader. That is why the file is on jest's `globalSetup` import chain.
- `src/infrastructure/http/frontend-link.ts`: a graph neighbor of this file. The file's content doesn't show how the two interact.

## Notes
- **Relative imports only.** The logger is on jest's `globalSetup` import chain, which runs outside path-alias resolution, so the file can't use path aliases.
- **`__dirname`, not `import.meta.url`.** This follows the same convention as `LOCALES_DIRECTORY` in `i18n/catalog.ts`.
- **Types come from `z.infer` on the schema.** Data that types a literal union isn't loaded at runtime. It is generated into a committed `as const` file instead (see `generate-spec.ts`).
- Because the read is synchronous and errors propagate uncaught, callers should invoke it at module or boot time.
- More detail is in `docs/understand/shared-rules.md#_4-·-how-it-loads`.
