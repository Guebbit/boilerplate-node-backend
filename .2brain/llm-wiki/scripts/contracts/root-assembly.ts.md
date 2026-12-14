---
source: scripts/contracts/root-assembly.ts
generated_at: 2026-12-14T07:14:36.701053+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/root-assembly.ts

## Purpose
Completes the root OpenAPI document from what each module ships. `shared/contracts/openapi.root.yaml` keeps only paths no module owns; this file appends a `$ref` for every module path, plus any missing tags and `x-tagGroups` families. That way adding a module edits nothing outside its own folder. The assembly logic is pure (text in, text out). Only `readModuleFragments` touches the disk.

## Key elements
- `ModuleFragment` (interface): what one module's fragment declares. It holds `section` (the folder name), `paths`, `tags`, optional `declaredTags` and optional `tier`.
- `pathRefFor(section, urlPath)`: builds `../../src/modules/<section>/openapi.yaml#/paths/<pointer>`. The URL path is JSON-Pointer escaped (`~` becomes `~0`, then `/` becomes `~1`).
- `assembleRoot(rootText, fragments)`: parses the root with `yaml`'s `parseDocument` and runs three steps: append paths, append missing tags, append tag groups. It returns the YAML with `lineWidth: 0` and `indent: 4`. It throws if the root has no `paths` map or if a path has two owners.
- `readModuleFragments(modulesRoot)`: lists modules that ship an OpenAPI fragment, alphabetically. For each it reads the fragment and returns its paths, the de-duplicated tags used by its operations, its declared tags and its tier.
- Internal helpers:
  - `appendModulePaths` adds a `$ref` per fragment path and detects duplicate claims.
  - `appendMissingTags` adds tags the root does not list.
  - `familyOfEachTag` decides which family each tag belongs to.
  - `appendTagGroups` places every tag into one `x-tagGroups` family.
  - `tierOfModule` reads `tags` from a module's descriptor file and derives its tier.

## Relationships
- `scripts/contracts/fragments.ts`: supplies `readModuleFragment` (parses one module's fragment), the `DeclaredTag` type and `TAG_FAMILY_OF_TIER` (tier to tag family).
- `scripts/modules-on-disk.ts`: `modulesWith(modulesRoot, 'openapi.yaml')` provides the folder-listing discovery.
- `scripts/docs/module-descriptor.ts`: `tierOfTags` turns a module's tags into a tier.
- `scripts/contracts/openapi-bundle.ts`: listed as a graph neighbor. This file's output is documented as the YAML handed to `redocly bundle`, but the file does not import it.
- Tests: `tests/unit/scripts/contracts/root-assembly.test.ts` covers the file directly. `tests/unit/scripts/contracts/authorization-bundle.test.ts` and `tests/unit/scripts/modules/new-module-needs-nothing.test.ts` are related through the graph. Neither is visible in this file's content.

## Notes
- Path ordering: root-owned paths come first, then module paths in section order.
- Duplicate paths are an error. The same URL claimed by two modules, or by a module and the root, throws with a message naming both owners.
- Tags already in the root keep their place. For descriptions, the first fragment in section order to declare a name wins; later duplicates are ignored.
- Tag family resolution runs in order:
  - a declaring module's tag `x-family`;
  - otherwise the family mapped from that module's tier;
  - otherwise `Other` (`FALLBACK_FAMILY`).

  Declarations are considered before mere usage, so a borrowed tag never lands in two groups.
- The root seeds the first group (`Core`, with `System`). Tags already placed in a group stay there. New families are appended in the order they are first met.
- Editing the `yaml` Document, rather than re-serialising a plain object, preserves comments, anchors and key order.
