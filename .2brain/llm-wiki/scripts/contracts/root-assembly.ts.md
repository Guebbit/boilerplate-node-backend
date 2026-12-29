---
source: scripts/contracts/root-assembly.ts
source_sha256: 518a0244794a1c0470e051c0aadd8f715802dd24661349bacfdd133c20540ac5
context_sha256: fd27ef30c8e8518398faff81248a1b0743ce27e89ef53733edc714ad8eecaa0a
generated_at: 2026-12-29T05:05:43.264014+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/root-assembly.ts

## Purpose
Completes the root OpenAPI document from what the modules ship, so adding a module edits nothing outside its own folder. `shared/contracts/openapi.root.yaml` keeps only paths no module owns. This file appends every module path (as `$ref`s), sign-in scheme, tag and tag group from the module fragments. The assembly step is pure (text in, text out); a separate helper reads fragments from disk. The result is handed to `redocly bundle`.

## Key elements
- `ModuleFragment` (interface): what one module's `openapi.yaml` declares: `section`, `paths`, `tags`, optional `declaredTags`, `tier`, `securitySchemes`.
- `pathRefFor(section, urlPath)`: builds the `../../src/modules/<section>/openapi.yaml#/paths/<escaped path>` `$ref`. It escapes JSON Pointer segments (`~` then `/`).
- `assembleRoot(rootText, fragments)`: the main pure function. It parses the root with `yaml`'s `parseDocument`, which preserves comments and key order. It then runs four steps and serialises with `lineWidth: 0, indent: 4`. It throws if the root has no `paths` map.
  - `appendModulePaths`: adds a `$ref` entry per fragment path, in section order. Throws if a path has two owners (two modules, or a module and the root).
  - `appendModuleSchemes`: copies `components.securitySchemes`. Throws on duplicate names.
  - `appendMissingTags`: adds tags the root doesn't already list. It uses the fragment's own description when declared, else a bare `{ name }`. The first declaration wins.
  - `appendTagGroups`: places every tag in exactly one `x-tagGroups` family. Existing groups are kept, and tags already placed stay.
- `familyOfEachTag` (internal): picks each tag's family. The declaring module decides first (via the tag's `x-family`, else the tier's family from `TAG_FAMILY_OF_TIER`). Otherwise the first module that uses the tag decides. The fallback family is `Other`.
- `tierOfModule` (internal): reads a module's `module.yaml` tags and derives the tier with `tierOfTags`. It returns `undefined` if there is no file.
- `readModuleFragments(modulesRoot)`: the disk-reading entry point. It lists modules that have an `openapi.yaml`, alphabetically, and builds a `ModuleFragment` for each.

## Relationships
- `./fragments`: supplies `readModuleFragment` (parses one module's `openapi.yaml`), the `TAG_FAMILY_OF_TIER` map, and the `DeclaredTag` type.
- `../modules-on-disk`: `modulesWith(modulesRoot, 'openapi.yaml')` provides the folder-listing discovery.
- `../docs/module-descriptor`: `tierOfTags` maps a module's tags to its tier.
- `./openapi-bundle`: a neighbor in the contracts pipeline. This file produces the text it bundles, but the file's content doesn't show how the two are wired together.
- Tests: `root-assembly.test.ts` covers this file directly. `authorization-bundle.test.ts` and `new-module-needs-nothing.test.ts` are related tests, probably exercising the assembled contract and the "new module edits nothing outside its folder" guarantee.

## Notes
- `assembleRoot` does no I/O. The caller reads the root file and writes the result.
- Section order, which is alphabetical from `readModuleFragments`, determines the order of paths, schemes and tags, and which declaration wins.
- Duplicate ownership of a path or scheme is a hard error. A duplicated tag is silently ignored (first wins).
- `parse as parseYaml` is imported separately from `parseDocument`, and both come from `yaml`.
