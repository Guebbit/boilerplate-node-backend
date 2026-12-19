---
source: scripts/contracts/root-assembly.ts
source_sha256: 55cc581bb7950f8f1c252e2cc96fd10ea945a037fbd975bfb2d32633fb32540c
context_sha256: fd27ef30c8e8518398faff81248a1b0743ce27e89ef53733edc714ad8eecaa0a
generated_at: 2026-12-19T04:29:35.270986+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/root-assembly.ts

## Purpose
Completes the root OpenAPI document from what modules ship on disk. `shared/contracts/openapi.root.yaml` lists only paths no module owns. This file appends every module path as a `$ref`, adds the tags the root lacks, and builds `x-tagGroups` families. Adding a module therefore edits nothing outside its folder. The assembly is pure: it takes text and fragment data and returns text, and the caller handles disk access and bundling.

## Key elements
- `ModuleFragment` (interface): what one module's fragment declares. It holds `section` (the folder name), `paths`, `tags`, optional `declaredTags` (tags with descriptions) and optional `tier`.
- `pathRefFor(section, urlPath)`: builds a `$ref` to the module's fragment, ending in `#/paths/<pointer>`. The URL path is JSON-Pointer escaped (`~` becomes `~0`, `/` becomes `~1`).
- `assembleRoot(rootText, fragments)`: the main entry point. It parses the root with `yaml`'s `parseDocument`, which keeps comments and key order. It then runs three steps and serialises with `lineWidth: 0, indent: 4`.
  - `appendModulePaths` adds a `$ref` per fragment path.
  - `appendMissingTags` adds tags the root doesn't list.
  - `appendTagGroups` places every tag in exactly one family.
- `readModuleFragments(modulesRoot)`: reads every module that ships a fragment file, in alphabetical order, and returns its `ModuleFragment`.
- Internal helpers:
  - `familyOfEachTag` decides each tag's family.
  - `tierOfModule` reads the tier from the tags in a module's descriptor file.
  - `FALLBACK_FAMILY` is `'Other'`.

## Relationships
- `./fragments`: supplies `readModuleFragment` (parses each module's fragment), the `DeclaredTag` type, and `TAG_FAMILY_OF_TIER` (tier-to-family map).
- `../modules-on-disk`: `modulesWith(modulesRoot, ...)` lists the modules, using the same folder-listing discovery rule as the other bundlers.
- `../docs/module-descriptor`: `tierOfTags` turns a module's tags into a tier.
- `./openapi-bundle`: a graph neighbor, but this file does not import it. Its doc comment says the output is "to hand to `redocly bundle`", so the bundler is the likely consumer.
- Tests: `root-assembly.test.ts` covers this file directly. `authorization-bundle.test.ts` and `new-module-needs-nothing.test.ts` are neighbors in the graph, but their contents aren't shown here.

## Notes
- Path ownership is exclusive. A URL claimed by two modules, or by a module and the root, throws `[openapi] path … is claimed by … and by module …`. A root with no `paths` map also throws.
- Tag precedence:
  - The first fragment, in section order, to declare a tag name supplies its description, and later duplicates are ignored.
  - A tag's family comes from its first declarer, using the tag's `x-family` or else its module's tier family. If no module declares it, the first module that uses it decides.
  - Tags already placed in a root group stay where they are.
  - Tags with no resolvable family fall back to `Other`.
- Order is significant: module paths are appended in the order of the `fragments` array, which `readModuleFragments` makes alphabetical.
- `tierOfModule` returns `undefined` when the module's descriptor file is absent.
- `yaml` is imported in two separate statements (`parseDocument` and friends, plus `parse as parseYaml`).
