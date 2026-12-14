---
source: tests/unit/scripts/contracts/asyncapi-section-fragments.test.ts
source_sha256: 59085844f9109aa2db12200b74b922bbce445535564b3e688b081b09ba078f2b
context_sha256: 910388393c0feaf4ca18e2ec7982dd70889aae9a20827497d2e44e1c7b851b30
generated_at: 2026-12-14T09:20:16.905183+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/asyncapi-section-fragments.test.ts

## Purpose
Jest unit tests for the AsyncAPI section-fragment helpers in `scripts/contracts/asyncapi-section-fragments.ts`. They cover how per-module `asyncapi.<section>.yaml` fragments are discovered, merged into a section document, used to extend `oneOf` unions via `x-extends`, and how OpenAPI `$ref`s inside fragments are localised.

## Key elements
- **`withSectionFragments` (webhooks)**: with the real modules root, calls the merge callback once per owner of `asyncapi.webhooks.yaml` and returns the same document. Calls for other sections that no module extends (e.g. `observability`) never invoke the merge callback.
- **`sectionFragments` ordering/lookup**: fragments are listed alphabetically by module directory (tested in a temp root). Fragments are matched by section name, so a section nobody extends yields `[]`.
- **`x-extends` handling** (`notifications` section, scratch modules root):
  - Appends `$ref`s for the listed names to the target union's `oneOf`.
  - Moves an extended union behind the variants it now references.
  - Terminates on reference cycles and keeps each schema once.
  - Throws on invalid input:
    - an `x-extends` key that names no `oneOf` in the section
    - a scalar `x-extends` map
    - a non-list value
    - an undeclared variant
    - a duplicate name
    - a name the union already holds
- **`localiseOpenApiReferences`**: copies a referenced schema from the module's `openapi.yaml` into the fragment.
  - The copy is inserted before its first user, once, tagged `x-openapi-schema`, and every ref is rewritten to `#/components/schemas/<Name>`.
  - It resolves `../<module>/openapi.yaml` refs to sibling modules.
  - It does not read the REST file when nothing references it.
  - It refuses a missing schema, a schema containing its own `$ref`, an open enum (`x-enum-from`), and a fragment that both declares and references the same schema.
- **Helpers**: `emptySection`, `section`, `mergeSchemas` (a minimal stand-in for the bundler's merge), `modulesRoot` and `restFile` (build temp fixtures, cleaned up in `afterEach`).

## Relationships
- Imports `withSectionFragments`, `sectionFragments` and `localiseOpenApiReferences` from `scripts/contracts/asyncapi-section-fragments.ts`, the module under test.
- Imports `MODULES_ROOT` and `modulesWith` from `scripts/modules-on-disk.ts`. The webhooks test uses them to compute the expected owner list from the modules actually installed.

## Notes
- Most tests use temporary directories (`mkdtempSync` under `os.tmpdir()`) so they don't depend on installed modules. The first webhooks test is the exception: it reads the real `MODULES_ROOT`.
- Documents are built with the `yaml` package's `parseDocument`, so the code under test works on `Document` objects, not plain JS.
- Error messages are asserted via regex, so those messages are part of the tested contract.
