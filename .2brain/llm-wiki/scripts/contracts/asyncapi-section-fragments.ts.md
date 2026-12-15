---
source: scripts/contracts/asyncapi-section-fragments.ts
source_sha256: 8708f954de017a95f50db3b8a17b436373c703fdab26c74ee0a6ad6432c97423
context_sha256: 9b5b756da9af47eb3769ee653570e06f823605292fc738db39b2de6bd3783667
generated_at: 2026-12-14T09:58:06.044122+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/asyncapi-section-fragments.ts

## Purpose
Handles the AsyncAPI fragments that modules ship for sections they don't own: module-owned webhook events (`webhooks`), notice payloads added to `notifications`, and backend-only `domain-events`. It discovers `src/modules/<m>/asyncapi.<section>.yaml` files and merges them into that section's document. It lives in its own file so the bundler needs only one call (`withSectionFragments`) and the discovery rule can be tested in isolation.

## Key elements
- `sectionFragments(section, modulesRoot = MODULES_ROOT)`: finds each module's `asyncapi.<section>.yaml` on disk and returns the absolute paths, alphabetically, via `modulesWith` and `orderSections`.
- `localiseOpenApiReferences(fragment, openapiFile)`: for payload fields that `$ref` a REST schema (`./openapi.yaml#/components/schemas/X`, or a sibling's `../<module>/openapi.yaml#...`), copies that schema into the fragment's `components.schemas` and repoints the ref at the copy. The copy is inserted just before the first schema that uses it and stamped with `x-openapi-schema: <name>`. It edits the document in place. It only reads a REST file when something references it.
- `restSchemaOf` (internal): fetches the REST schema and throws if it is missing, contains a `$ref`, or is an open enum (`x-enum-from`).
- `appendExtensions` (internal): reads the fragment's `x-extends: { <Schema>: [names] }` and appends each name as a `$ref` to that schema's `oneOf` in the section document. It uses `parseExtendsMap` and `requireDeclared`. It throws if the target has no `oneOf`, a name isn't declared in the fragment, or the union already holds the name.
- `orderByReference` (internal): reorders `components.schemas` so every schema follows the schemas it references. Schemas already in order keep their place, and cycles are guarded.
- `localReferencesIn` (internal): collects the local `#/components/schemas/X` refs inside a node.
- `withSectionFragments(section, document, merge, modulesRoot)`: the entry point. It folds every module's fragment into the section document, using the bundler-supplied `merge` callback (which refuses keys that two owners both declare). It returns the same document with the channels, messages and schemas merged in and the `x-extends` names appended. The file's body is cut off in the provided excerpt, so the exact sequence of steps inside it isn't documented here.

## Relationships
- `./fragments`: supplies `readOpenApiFragment` and the `OpenApiFragment` type, used to read the REST schemas being copied.
- `./section-order`: `orderSections` sorts the discovered module names.
- `./extends-map`: `parseExtendsMap` and `requireDeclared` handle `x-extends`, the same convention as on the OpenAPI side.
- `../modules-on-disk`: provides `MODULES_ROOT` and `modulesWith` for discovery.
- `./asyncapi-bundles`: the bundler that calls `withSectionFragments` and supplies the `merge` function.
- `./asyncapi-webhook-events`: webhook-event names built on this discovery live there, not here.
- Tests: `asyncapi-section-fragments.test.ts` covers this file. `authorization-bundle.test.ts` and `paired-frontend-path.test.ts` are also graph neighbors.

## Notes
- Open enums (`x-enum-from`) are deliberately refused. A copy would be the owner's raw file without the values that extending modules add.
- Copies are placed in order because the Zod emitter declares schemas in order. The same reason drives `orderByReference`, which moves an extended union behind the variants appended to it.
- The `x-openapi-schema` marker lets the type generators import the existing type instead of declaring a second one.
- A fragment that both declares a schema name itself and references it from the REST contract raises an error.
- `modulesRoot` can be overridden so tests can use a scratch module tree.
