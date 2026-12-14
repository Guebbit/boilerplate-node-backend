---
source: scripts/contracts/asyncapi-section-fragments.ts
source_sha256: 8708f954de017a95f50db3b8a17b436373c703fdab26c74ee0a6ad6432c97423
context_sha256: 9b5b756da9af47eb3769ee653570e06f823605292fc738db39b2de6bd3783667
generated_at: 2026-12-14T07:08:35.764519+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/asyncapi-section-fragments.ts

## Purpose
Handles the AsyncAPI fragments that modules ship for sections they don't own: `webhooks` (module-owned webhook events), `notifications` (extra notice payloads) and `domain-events` (backend-only). It discovers each module's `src/modules/<m>/asyncapi.<section>.yaml` and merges it into that section's document. It lives in its own file so the bundler needs only one call (`withSectionFragments`) and the discovery rule can be tested on its own.

## Key elements
- `sectionFragments(section, modulesRoot = MODULES_ROOT)`: returns the absolute paths of `asyncapi.<section>.yaml` files, one per module that has one, in alphabetical order. It uses `modulesWith` and `orderSections`.
- `localiseOpenApiReferences(fragment, openapiFile)`: edits the fragment in place.
  - It finds `$ref`s into a REST `openapi.yaml`, either the module's own (`./openapi.yaml#/components/schemas/X`) or a sibling's (`../<module>/openapi.yaml#...`).
  - It copies each referenced schema into the fragment's `components.schemas`, just before the first schema that uses it, so the bundle stands alone.
  - It stamps each copy with `x-openapi-schema: <name>`, which the type generators read so they import the REST type instead of declaring a second one.
  - It rewrites each ref to `#/components/schemas/<name>`.
  - It reads a REST file only when something references it.
  - It throws if the referenced schema is missing, contains a `$ref`, or is an open enum (`x-enum-from`), or if the fragment already declares that name itself.
- `appendExtensions` (internal): reads the fragment's `x-extends: { <Schema>: [names] }` through `parseExtendsMap` and `requireDeclared`. It appends each name as a `$ref` to the target schema's `oneOf` in the section document. It throws if the target has no `oneOf`, a name isn't declared in the fragment, or the union already holds the name.
- `orderByReference` (internal): reorders `components.schemas` so every schema comes after the schemas it references. This is needed because the Zod emitter declares schemas in order and an extended union has to move behind the variants appended to it. Schemas already in order keep their place. A cycle stops instead of looping.
- `withSectionFragments(section, document, merge, modulesRoot)`: the entry point the bundler calls. It folds every module's fragment for the section into the section's document and returns that document. It takes the bundler's `merge` callback, which refuses a key that two owners both declare. The body is not visible in the source excerpt I was given, so I can't describe the exact order of steps.
- Internal helpers: `localiseReferencesIn`, `localReferencesIn`, `restSchemaOf`, and the constants `OPENAPI_SCHEMA_MARKER`, `OPENAPI_SCHEMA_REF` and `LOCAL_SCHEMA_REF`.

## Relationships
- `./fragments`: supplies `readOpenApiFragment` and the `OpenApiFragment` type, used to read the REST schemas that get copied in.
- `./section-order`: `orderSections` gives the alphabetical ordering of discovered modules.
- `./extends-map`: `parseExtendsMap` and `requireDeclared` handle `x-extends`, shared with the OpenAPI side.
- `../modules-on-disk`: supplies `MODULES_ROOT` and `modulesWith`, which finds the modules that have the fragment file.
- `./asyncapi-bundles`: the bundler that calls `withSectionFragments` (per the header comment).
- `./asyncapi-webhook-events`: holds the webhook-event names built on this discovery rule.
- Tests: `tests/unit/scripts/contracts/asyncapi-section-fragments.test.ts` covers this file directly. `authorization-bundle.test.ts` and `paired-frontend-path.test.ts` are related neighbors. The excerpt doesn't show how they use it.

## Notes
- Fragments merge only into the section they are named for.
- Open enums can't be referenced from a fragment. A copy would hold the owner's raw values and miss what the extender modules add.
- The `modulesRoot` parameters default to the real `src/modules` and exist so tests can point at a scratch tree.
