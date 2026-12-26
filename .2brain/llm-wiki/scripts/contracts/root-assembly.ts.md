---
source: scripts/contracts/root-assembly.ts
source_sha256: 55cc581bb7950f8f1c252e2cc96fd10ea945a037fbd975bfb2d32633fb32540c
context_sha256: fd27ef30c8e8518398faff81248a1b0743ce27e89ef53733edc714ad8eecaa0a
generated_at: 2026-12-24T23:31:54.626508+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/root-assembly.ts

## Purpose
Completes the root OpenAPI document from what the modules ship. `shared/contracts/openapi.root.yaml` keeps only paths no module owns. This file appends a `$ref` for every module path, declares missing tags, and builds `x-tagGroups`, so adding a module edits nothing outside its folder. The core is pure: it takes the root's text and the fragment data and returns YAML text to bundle. A separate reader function does the disk access.

## Key elements
- `ModuleFragment` (interface): one module's `section` (folder name), `paths`, `tags` used by its operations, optional `declaredTags` (with descriptions), and optional `tier`.
- `pathRefFor(section, urlPath)`: builds `../../src/modules/<section>/openapi.yaml#/paths/<pointer>`. The URL is JSON-Pointer-escaped (`~` becomes `~0`, then `/` becomes `~1`).
- `assembleRoot(rootText, fragments)`: the main pure function. It parses the root with `yaml`'s `parseDocument`, so comments, anchors and key order are preserved. It then applies three steps and serialises with `lineWidth: 0, indent: 4`.
  - `appendModulePaths` adds a `$ref` entry per fragment path, in the order the fragments are given.
  - `appendMissingTags` adds tags the root doesn't already list.
  - `appendTagGroups` places every tag in exactly one `x-tagGroups` family.
- `readModuleFragments(modulesRoot)`: the disk-reading entry point. It uses `modulesWith(modulesRoot, 'openapi.yaml')` to list modules, then reads each fragment. It collects the paths, the deduplicated operation tags, the declared tags, and the tier.
- `tierOfModule` (internal): reads the module's `module.yaml` `tags` and derives the tier with `tierOfTags`. It returns `undefined` if the file is missing.
- `familyOfEachTag` (internal): decides each tag's family. The first module that declares a tag decides, using its `x-family` or else the family for its tier. Otherwise the first module that uses the tag decides. The fallback family is `'Other'`.

## Relationships
- `scripts/contracts/fragments.ts`: supplies `readModuleFragment`, `TAG_FAMILY_OF_TIER` (tier to family map) and the `DeclaredTag` type.
- `scripts/modules-on-disk.ts`: `modulesWith` does folder-based module discovery.
- `scripts/docs/module-descriptor.ts`: `tierOfTags` derives a module's tier from the tags it reads.
- `scripts/contracts/openapi-bundle.ts`: not imported here. By its description, this file produces the text that gets handed to `redocly bundle`, and the bundler is the likely consumer.
- Tests: `tests/unit/scripts/contracts/root-assembly.test.ts` covers this module directly. `authorization-bundle.test.ts` and `new-module-needs-nothing.test.ts` are related tests in the graph.

## Notes
- A path claimed by two modules, or by a module and the root, throws an error. So does a root with no `paths` map.
- The first fragment (in section order) to declare a tag wins. Later redeclarations are ignored.
- Tags already in a root group, or already listed in the root's `tags`, keep their place.
- If the root lacks `x-tagGroups`, it is created. Families are appended in the order they are first met.
- `readModuleFragments` returns fragments alphabetically, which sets the order of the appended paths.
- The file imports `yaml` twice, once for the Document API and once as `parseYaml`.
