---
source: src/infrastructure/config/shared-rules/load.ts
source_sha256: 2e2c6fbf558cc1a3e995510a8a6dc333b28043284661c310999ba4df9c939f3e
context_sha256: e41a025834a84fd7da6900b9b6c15df3b7fab7417cf2b38040e2169f7d942b8c
generated_at: 2026-12-14T10:38:50.228275+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/load.ts

## Purpose
Loads a YAML rule table shared by both backends from the repo-root `shared/` directory, then parses it and validates it against a Zod schema once, at boot. A malformed or schema-violating file fails the boot rather than a request.

## Key elements
- `loadSharedRules<T>(name, schema, folder = 'rules')`: reads `shared/<folder>/<name>.yaml` synchronously, parses it with `yaml`, and checks it with `schema.safeParse`. It returns the typed data, with the type inferred from the schema via `z.infer`. On failure it throws an `Error` that names the file and lists every schema issue (via `z.prettifyError`), prefixed `[shared-rules]`.
- `SharedRulesFolder`: the type `'rules' | 'scenarios'`, which lists the folders under `shared/` that hold schema-checked YAML.
- `SHARED_DIRECTORY` (module-private): the repo-root `shared/` path, resolved from `__dirname`.

## Relationships
- `scenarios/personas-schema.ts` and `scenarios/rate-limits.ts` sit in the `scenarios` folder and are the schema/data counterparts for that folder. The `folder` parameter exists to load YAML from there.
- `src/infrastructure/adapters/log-scrub.ts` is the logger-side consumer. The module header says the logger reads its redaction lists through this loader.
- `src/infrastructure/http/frontend-link.ts` is another graph neighbor. Nothing in this file shows how the two interact.

## Notes
- Imports must be relative, not path-aliased. The logger is on jest's `globalSetup` import chain, which runs outside path-alias resolution.
- `__dirname` is used instead of `import.meta.url`, for the same reason as `LOCALES_DIRECTORY` in `src/infrastructure/i18n/catalog.ts`.
- Data that types a literal union is not loaded here. It is generated into a committed `as const` file (see `generate-spec.ts`).
- `yaml`'s `parse` throws on syntax errors and names the line. Schema errors are reported separately through the wrapped error.
- More background is in `docs/understand/shared-rules.md#_4-·-how-it-loads`.
