---
source: tests/unit/scripts/contracts/asyncapi-section-fragments.test.ts
generated_at: 2026-12-14T14:05:51.115947+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/asyncapi-section-fragments.test.ts

## Purpose
Jest unit tests for the AsyncAPI section-fragment helpers in `scripts/contracts/asyncapi-section-fragments.ts`. They cover how per-module `asyncapi.<section>.yaml` fragments are discovered and merged into a section document, how `x-extends` extends `oneOf` unions, and how OpenAPI `$ref`s inside a fragment are localised into the fragment.

## Key elements
- **`describe('withSectionFragments')`**
  - For `webhooks`, calls the merge callback once per owning module. It compares the owners against `modulesWith(MODULES_ROOT, 'asyncapi.webhooks.yaml')` and returns the same document.
  - Other sections (e.g. `observability`) trigger no merge.
  - `sectionFragments('webhooks', root)` lists modules alphabetically, checked against a temp directory.
- **`describe('sections other than webhooks')`**
  - `sectionFragments` finds fragments named for the section (the tests use a scratch `asyncapi.notifications.yaml` in a temp module) and returns `[]` for a section nobody extends.
  - Merging a fragment appends its `x-extends` names as `$ref`s to the target union's `oneOf`.
  - An extended union is reordered after the variants it now references. The schema order checked is `Own`, `ShopPayload`, `Payload`.
  - A reference cycle does not loop, and every schema is kept once.
  - Invalid `x-extends` throws, in these cases:
    - the name matches no `oneOf` in the section
    - the value is a scalar map or a non-list
    - a variant is undeclared
    - a name is listed twice
    - the union already holds the name
- **`describe('localiseOpenApiReferences')`**
  - Copies a referenced schema from the module's `openapi.yaml` into the fragment, placed before its first user and only once. The copy is tagged `x-openapi-schema` and the refs are rewritten to `#/components/schemas/...`.
  - Resolves `../<module>/openapi.yaml` refs against a sibling module's REST file.
  - Does not read the REST file when nothing references it.
  - Throws on these inputs:
    - a missing schema
    - a schema that holds its own `$ref` (`no self-contained schema`)
    - an open enum (`x-enum-from`)
    - a fragment that declares the schema it also references
- **Helpers:**
  - `emptySection`, `section` and `mergeSchemas` build fixture documents and a simplified merge.
  - `modulesRoot` and `restFile` create temp directories, which are removed in `afterEach`.

## Relationships
- Tests `withSectionFragments`, `sectionFragments` and `localiseOpenApiReferences` from `scripts/contracts/asyncapi-section-fragments.ts`.
- Imports `MODULES_ROOT` and `modulesWith` from `scripts/modules-on-disk.ts`. The webhooks test uses them as the expected owner list for the real modules on disk.

## Notes
- The webhooks test depends on whichever modules are installed. It only checks that each owner appears once, and the sorted order is tested separately with a temp directory.
- The temp-directory fixtures are the only ones that exercise `x-extends` and localisation. The merge callback is a `jest.fn()` or the simplified `mergeSchemas`, not the real bundler merge.
- Documents are parsed with the `yaml` package's `parseDocument`.
