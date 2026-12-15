---
source: tests/unit/scripts/contracts/root-assembly.test.ts
source_sha256: c190ad60e30e11eaae5c47230f9464e2fb81998ff94939397912b9a74485817c
context_sha256: 3cb5f31ff18f33558bac42cdfdaa4821760d298ced209b6d1218538099a7e353
generated_at: 2026-12-14T14:09:17.180065+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/root-assembly.test.ts

## Purpose
Unit tests for `assembleRoot` and `pathRefFor` from `scripts/contracts/root-assembly`. They check how per-module fragments (paths, tags, declared tags, tier) are merged into a root OpenAPI YAML document, including conflict detection, comment preservation, and tag-group (`x-tagGroups`) construction.

## Key elements
- `ROOT`: a fixture YAML root with an `Alpha` tag that has a description, an `x-tagGroups` entry `Core`, a `/` system path, and a `# ---------- system ----------` comment. It has no module paths.
- `alpha`, `widgets`: sample `ModuleFragment` objects (`section`, `paths`, `tags`).
- `assembled(fragments)`: runs `assembleRoot(ROOT, fragments)` and parses the result with `yaml`, returning `tags`, `paths` and `x-tagGroups`.
- `groupsOf(fragments)`: maps the assembled `x-tagGroups` to `[name, tags]` pairs.
- `describe('assembleRoot')` tests cover:
  - Module paths and tags are appended after the root's own, in the order given. Each module path becomes a `$ref` built by `pathRefFor`.
  - A path claimed by two modules throws, naming both. A path the root already owns throws too.
  - The root's own paths, an existing tag description and the root's comments are preserved.
  - `pathRefFor('a', '/x~y/{id}')` gives `../../src/modules/a/openapi.yaml#/paths/~1x~0y~1{id}`, which is JSON-pointer escaping.
  - A root with no `paths` map throws.
  - A fragment's `declaredTags` supply the tag description. A tag that is only used is declared bare. A declared tag appears even if no operation uses it.
- Nested `tag families` tests cover:
  - A declared tag's `x-family` names its group, and the root's `Core` seed is kept.
  - With no family, the group name comes from the module `tier` (`shop` becomes `Shop`).
  - A tag borrowed by another module is filed under the declaring module's family, in one group only.

## Relationships
- Tests `scripts/contracts/root-assembly.ts` directly. It imports `assembleRoot`, `pathRefFor` and the `ModuleFragment` type.
- `src/modules/locales/tests/contract/api.contract.test.ts` is a neighbor in the graph. This file does not import it, and no interaction is visible here.

## Notes
- The path-ref expectation hard-codes the layout `../../src/modules/<section>/openapi.yaml`.
- The tests use globals (`describe`, `it`, `expect`) with no import, so they rely on the test runner's global setup.
