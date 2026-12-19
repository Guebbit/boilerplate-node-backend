---
source: scripts/contracts/root-assembly.ts
generated_at: 2026-12-19T06:04:22.804212+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/root-assembly.ts

## Purpose
Completes the root OpenAPI document from what modules ship on disk. `shared/contracts/openapi.root.yaml` lists only paths no module owns. This file appends every module path, the missing tags and the `x-tagGroups` families to it. This is what lets a new module join the contract without any edit outside its own folder. The assembly is pure: it takes text in and returns text out, and the caller owns the disk.

## Key elements
- `ModuleFragment` (interface): what one module's `openapi.yaml` declares that the root needs. It holds `section` (the folder name), `paths`, the `tags` its operations use, optional `declaredTags` (with descriptions) and an optional `tier`.
- `pathRefFor(section, urlPath)`: builds the `$ref` string `../../src/modules/<section>/openapi.yaml#/paths/<escaped path>`. It escapes JSON Pointer segments (`~` becomes `~0`, then `/` becomes `~1`).
- `assembleRoot(rootText, fragments)`: the main function. It parses the root with `yaml`'s `parseDocument`, so comments and key order survive. It then runs three steps and serialises with `lineWidth: 0, indent: 4`. It throws if the root has no `paths` map or if a path has two owners.
  - `appendModulePaths` adds a `$ref` entry per fragment path, in section order. It throws if a URL is claimed twice, either by two modules or by a module and the root.
  - `appendMissingTags` adds tags the root doesn't list. A tag gets the first declaring fragment's description, or a bare `{ name }` if it is only used.
  - `appendTagGroups` puts every tag in exactly one `x-tagGroups` family. It uses `familyOfEachTag` to choose the family.
- `familyOfEachTag` (internal): the first module to declare a tag decides its family. That is the tag's `x-family`, or the family mapped from the module's tier through `TAG_FAMILY_OF_TIER`. Otherwise the first module whose operations use the tag decides. The fallback family is `Other`.
- `readModuleFragments(modulesRoot)`: reads every module that ships an `openapi.yaml`, alphabetically. For each it builds a `ModuleFragment` from the parsed fragment and the module's tier.
- `tierOfModule` (internal): reads the string tags from a module's `module.yaml` and derives the tier with `tierOfTags`. It returns `undefined` if the file is missing.

## Relationships
- `./fragments` supplies `readModuleFragment` (parses a module's fragment), `TAG_FAMILY_OF_TIER` (maps tier to tag family) and the `DeclaredTag` type.
- `../modules-on-disk` supplies `modulesWith(modulesRoot, 'openapi.yaml')`, the folder-listing rule that decides which modules are in the contract.
- `../docs/module-descriptor` supplies `tierOfTags`, which turns a module's tags into a tier.
- `./openapi-bundle` is a graph neighbor. It is not imported here. The returned text is meant for `redocly bundle`, which the bundler runs.
- Tests: `root-assembly.test.ts` covers this file directly. `authorization-bundle.test.ts` and `new-module-needs-nothing.test.ts` are related neighbors. The latter checks the "adding a module edits nothing outside its folder" goal.

## Notes
- `assembleRoot` only edits the document it parses. It does no file I/O. Only `readModuleFragments` and `tierOfModule` touch the disk.
- Path order is the root's own paths first, then module paths in the order of `fragments`.
- Tags the root already lists, or already places in a group, keep their place. A tag declared by a later fragment with a name already seen is ignored.
- `yaml` is imported twice, once for the Document API and once as `parseYaml` for reading module tags.
