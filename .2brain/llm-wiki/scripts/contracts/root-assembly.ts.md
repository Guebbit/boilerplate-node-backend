---
source: scripts/contracts/root-assembly.ts
generated_at: 2026-12-14T10:04:17.442897+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/root-assembly.ts

## Purpose
Completes the root OpenAPI document from what each module ships. `shared/contracts/openapi.root.yaml` lists only paths no module owns. This file appends a `$ref` for every module path, plus the missing tags and `x-tagGroups` families. That way adding a module edits nothing outside its own folder. The core logic is pure (text and fragments in, YAML text out), and the caller handles disk writes and bundling.

## Key elements
- `ModuleFragment` (interface): what one module's `openapi.yaml` declares: `section` (folder name), `paths`, `tags` used, optional `declaredTags` (with descriptions) and optional `tier`.
- `pathRefFor(section, urlPath)`: builds `../../src/modules/<section>/openapi.yaml#/paths/<pointer>`, with JSON Pointer escaping (`~` → `~0`, then `/` → `~1`).
- `assembleRoot(rootText, fragments)`: parses the root with `yaml`'s `parseDocument`, so comments and key order survive. It then runs three steps and returns `document.toString({ lineWidth: 0, indent: 4 })`:
  - `appendModulePaths`: adds a `$ref` entry per fragment path, in fragment order after the root's own paths. It throws if a path has two owners (two modules, or a module and the root).
  - `appendMissingTags`: adds tags the root doesn't list. A tag a fragment declares uses that description, and the first declaration in section order wins. A tag that is only used becomes a bare `{ name }`.
  - `appendTagGroups`: puts every tag into exactly one `x-tagGroups` family, creating groups as needed.
  - It throws if the root has no `paths` map.
- `readModuleFragments(modulesRoot)`: discovers modules that have an `openapi.yaml` and returns their `ModuleFragment`s. For each it reads paths, de-duplicated operation tags, declared tags and tier.
- Internal helpers:
  - `familyOfEachTag`: decides each tag's family.
  - `tierOfModule`: reads the `tags` in a module's `module.yaml` and extracts the tier.
  - `FALLBACK_FAMILY` (`'Other'`).

## Relationships
- `scripts/modules-on-disk.ts` (`modulesWith`): module discovery by folder listing, for modules shipping an `openapi.yaml`.
- `scripts/contracts/fragments.ts`: supplies `readModuleFragment`, the `DeclaredTag` type and `TAG_FAMILY_OF_TIER` (tier → family map).
- `scripts/docs/module-descriptor.ts` (`tierOfTags`): derives a module's tier from a module's tags.
- `scripts/contracts/openapi-bundle.ts`: the likely consumer (it hands the assembled text to `redocly bundle`), though the shown file does not import or reference it.
- Tests: `tests/unit/scripts/contracts/root-assembly.test.ts` is the direct unit test. `tests/unit/scripts/contracts/authorization-bundle.test.ts` and `tests/unit/scripts/modules/new-module-needs-nothing.test.ts` are related tests and likely exercise this assembly.

## Notes
- Family resolution for a tag (in `familyOfEachTag`):
  - The module that first declares a tag decides its family, using the tag's `x-family` if set.
  - Otherwise it falls back to the declaring module's tier via `TAG_FAMILY_OF_TIER`.
  - Otherwise it uses `Other`.
  - A tag only used by a module takes the family of the first module that uses it, so a borrowed tag never lands in two groups.
- Tags already in a root group, and tags the root already lists, stay where they are.
- `readModuleFragments` returns fragments alphabetically, so path and tag order follows module folder name.
- The `$ref` target is hard-coded relative to the root's location (`../../src/modules/...`).
