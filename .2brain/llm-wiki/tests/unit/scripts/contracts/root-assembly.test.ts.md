---
source: tests/unit/scripts/contracts/root-assembly.test.ts
source_sha256: c190ad60e30e11eaae5c47230f9464e2fb81998ff94939397912b9a74485817c
context_sha256: 5ae5aa02633275342173ee5c5224f05a435cfc66c4190b66b345106282e3f796
generated_at: 2026-12-14T09:23:45.873282+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/root-assembly.test.ts

## Purpose
Unit tests for `assembleRoot` and `pathRefFor` from `scripts/contracts/root-assembly`. They check how per-module fragments (paths, tags, tag families) are merged into a root OpenAPI YAML document, and which conflicts are rejected.

## Key elements
- `ROOT` – fixture root YAML. It has an `openapi` version, an `Alpha` tag with a description, an `x-tagGroups` entry `Core` containing `Alpha`, a commented system path `/`, and no module paths.
- `alpha`, `widgets` – sample `ModuleFragment` objects (`section`, `paths`, `tags`).
- `assembled(fragments)` – runs `assembleRoot(ROOT, fragments)` and parses the result with `yaml`.
- `groupsOf(fragments)` – returns the assembled `x-tagGroups` as `[name, tags]` pairs.
- `describe('assembleRoot')` covers:
  - Ordering: module paths and tags are appended after the root's own, in the order given. Each module path becomes a `$ref` built by `pathRefFor`.
  - Conflicts: a path claimed by two modules throws, naming both. A path the root already owns also throws.
  - Preservation: the root's own paths, existing tag descriptions and YAML comments are kept.
  - JSON-pointer escaping: `pathRefFor` turns `/x~y/{id}` into `../../src/modules/a/openapi.yaml#/paths/~1x~0y~1{id}`.
  - Missing input: a root with no `paths` map throws.
  - `declaredTags`: a declared tag uses the fragment's description, a tag that is only used is emitted bare, and a declared tag is listed even if no operation uses it.
- Nested `tag families` tests cover how `x-tagGroups` are built:
  - The root's seed group is kept.
  - A declared tag's `x-family` names its group.
  - Without `x-family`, the group is the module's `tier`, capitalised (`shop` becomes `Shop`).
  - A tag borrowed by another module takes the family of the module that declares it, and appears in only one group.

## Relationships
Tests only `scripts/contracts/root-assembly.ts`. They import `assembleRoot`, `pathRefFor` and the `ModuleFragment` type from it. Nothing is mocked.

## Notes
- Expected error messages are matched by regex, for example `/\/alpha is claimed by module alpha and by module rival/`, `/path \/ is claimed by the root and by module shadow/` and `/no \`paths\` map/`. Changing the wording in the source breaks these tests.
- The `$ref` target path is hard-coded relative to `src/modules/<section>/openapi.yaml`.
