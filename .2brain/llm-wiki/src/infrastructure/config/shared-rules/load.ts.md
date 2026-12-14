---
source: src/infrastructure/config/shared-rules/load.ts
source_sha256: 2e2c6fbf558cc1a3e995510a8a6dc333b28043284661c310999ba4df9c939f3e
context_sha256: e41a025834a84fd7da6900b9b6c15df3b7fab7417cf2b38040e2169f7d942b8c
generated_at: 2026-12-14T07:48:02.863869+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/load.ts

## Purpose
Loads a rule table shared by both backends from `shared/<folder>/<name>.yaml`, parses it, and validates it against a Zod schema. This happens once at boot, so a malformed file fails startup rather than a request.

## Key elements
- `loadSharedRules(name, schema, folder = 'rules')`: reads `shared/<folder>/<name>.yaml` synchronously, parses it with `yaml`, and runs `schema.safeParse`. It returns the typed document (`T`, inferred from the schema). On a schema mismatch it throws an `Error` that names the file and lists every issue via `z.prettifyError`. A YAML syntax error is thrown by `yaml`'s `parse`, which names the line.
- `SharedRulesFolder`: the type `'rules' | 'scenarios'`, which lists the folders under `shared/` that hold schema-checked YAML.
- `SHARED_DIRECTORY` (private): the repo-root `shared/` directory, resolved from `__dirname` as four levels up.

## Relationships
The graph neighbors are `scenarios/personas-schema.ts`, `scenarios/rate-limits.ts`, `src/infrastructure/adapters/log-scrub.ts` and `src/infrastructure/http/frontend-link.ts`. This file's content does not show how any of them use it. The only hint is that the logger reads its redaction lists through this loader, which fits `log-scrub.ts`. The `scenarios` folder option fits the two `scenarios/` neighbors, but nothing in the file confirms either connection.

## Notes
- It uses relative imports only. The logger loads its redaction lists through this file, and the logger is on jest's `globalSetup` import chain, which runs outside path-alias resolution.
- It uses `__dirname` rather than `import.meta.url`, for the same reason as `LOCALES_DIRECTORY` in `src/infrastructure/i18n/catalog.ts`.
- Types come from `z.infer` on the schema. Data that types a literal union is not loaded here. It is generated into a committed `as const` file (see `generate-spec.ts`).
- Reads are synchronous (`readFileSync`), which suits boot-time loading.
- Further documentation: `docs/understand/shared-rules.md#_4-·-how-it-loads`.
