---
source: scripts/contracts/root-assembly.ts
source_sha256: 518a0244794a1c0470e051c0aadd8f715802dd24661349bacfdd133c20540ac5
context_sha256: fd27ef30c8e8518398faff81248a1b0743ce27e89ef53733edc714ad8eecaa0a
generated_at: 2026-12-29T05:52:20.527323+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/root-assembly.ts

## Purpose
Completes the root OpenAPI document from what modules ship, so adding a module edits nothing outside its own folder. `shared/contracts/openapi.root.yaml` keeps only paths no module owns. This file appends every module path, sign-in scheme and tag, plus `x-tagGroups`, using what each module's `openapi.yaml` declares. `assembleRoot` is pure: it takes text in and returns text out, and the caller owns the disk. Its output is handed to `redocly bundle`.

## Key elements
- **`ModuleFragment`** (interface): what one module declares that the root needs. Its fields are `section`, `paths`, `tags`, optional `declaredTags`, optional `tier`, and optional `securitySchemes`.
- **`pathRefFor(section, urlPath)`**: builds the `$ref` `../../src/modules/<section>/openapi.yaml#/paths/<escaped path>`. It applies JSON Pointer escaping (`~` → `~0`, then `/` → `~1`).
- **`assembleRoot(rootText, fragments)`**: the main entry point. It parses the root with `yaml`'s `parseDocument`, which preserves comments and key order. It then runs these steps in order:
  1. `appendModulePaths`: adds a `$ref` entry for each fragment path.
  2. `appendModuleSchemes`: copies `components.securitySchemes`.
  3. `appendMissingTags`: declares tags the root doesn't list.
  4. `appendTagGroups`: places every tag in exactly one `x-tagGroups` family.

  It serialises with `lineWidth: 0, indent: 4`.
- **`readModuleFragments(modulesRoot)`**: the disk-reading side. It lists modules that have an `openapi.yaml` (via `modulesWith`), reads each with `readModuleFragment`, and builds a `ModuleFragment` with paths, de-duplicated operation tags, declared tags, tier and security schemes. Results are alphabetical.
- **`tierOfModule`** (internal): reads `module.yaml`'s `tags` and derives the tier with `tierOfTags`. It returns `undefined` if the file is missing or has no tags array.
- **`familyOfEachTag`** (internal): decides each tag's family. The first module to declare a tag decides, using its `x-family` or else the family for that module's tier. Otherwise the first module that uses the tag decides. The final fallback family is `Other`.

## Relationships
- **`./fragments`**: supplies `readModuleFragment`, `TAG_FAMILY_OF_TIER` (tier → family) and the `DeclaredTag` type.
- **`../modules-on-disk`**: `modulesWith(modulesRoot, 'openapi.yaml')` provides module discovery by folder listing.
- **`../docs/module-descriptor`**: `tierOfTags` derives a module's tier from its tags.
- **`openapi-bundle.ts`**: a graph neighbour. It presumably consumes `assembleRoot` output for bundling, but that isn't visible in this file.
- **Tests**:
  - `root-assembly.test.ts` covers this file directly.
  - `authorization-bundle.test.ts` and `new-module-needs-nothing.test.ts` are related neighbours. Their exact assertions aren't visible here.

## Notes
- Duplicate ownership throws an `[openapi]` error. This covers a path claimed by two modules or by a module and the root, and a security scheme declared twice. A root with no `paths` map also throws.
- For a tag declared by several fragments, the first in section order wins. Later declarations are ignored.
- Tags the root already lists keep their place, and tags already in an `x-tagGroups` group stay where they are.
- The root's own groups are seeded first (`Core`, with `System`). Other families are appended in the order they are first met.
- Fragment order determines output order, so callers must pass fragments in the order they should be appended. `readModuleFragments` supplies them alphabetically.
