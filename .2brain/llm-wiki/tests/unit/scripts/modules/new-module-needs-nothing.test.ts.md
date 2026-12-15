---
source: tests/unit/scripts/modules/new-module-needs-nothing.test.ts
source_sha256: a4a9ba6a6aa3bdd9cc9a89db84a02518c14f668f2a228a6fb00edd3efc65fb8f
context_sha256: 81d9041bd33166c3634c97bc1916594274ce024c03b50285240e14f050bd38bc
generated_at: 2026-12-14T14:13:39.394459+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/modules/new-module-needs-nothing.test.ts

## Purpose
Asserts the "genericity claim": adding a module requires only a module folder. The test builds a throwaway `widgets` module (alongside an existing `feedback` module) in a temporary scratch tree, with no registry entry, root-contract edit, or test-table edit. It then checks that each module-tree-reading script picks the new module up automatically.

## Key elements
- `scratch` / `modulesRoot()` — path of the temp repo root (created with `mkdtempSync` in `beforeAll`, removed in `afterAll`) and its `src/modules` folder.
- `write(relative, content)` — helper that writes a file into the scratch tree, creating parent directories.
- `beforeAll` fixture — writes `module.yaml` and `openapi.yaml` for `feedback` and `widgets`, plus a probes file and two docs pages for `widgets` (a main page and a "deeper" page), all inside the scratch tree only.
- Test group `a module folder alone is enough`, with five cases:
  - **Descriptor** — `readAllModuleDescriptors` returns exactly `feedback` and `widgets`.
  - **Root contract** — `assembleRoot` with `readModuleFragments` adds `/widgets` and `/widgets/{id}` paths, the `Widgets` tag, and an `x-tagGroups` entry. The real `shared/contracts/openapi.root.yaml` is read as input, and no `shared` folder is created in the scratch tree.
  - **Client collections** — `modulesDeclaringProbes` returns `['widgets']`.
  - **Docs index and sidebar** — `readCatalog`, `renderModuleList` and `moduleSidebar` list `widgets` with its summary and deeper page, and the sidebar groups are `Overview`, `Core`, `Demo shop`.
  - **Router guard** — `routedModulesOf` with a virtual registry keeps `widgets` (which has mounts) and drops `headless` (which has none).

## Relationships
- `scripts/docs/module-descriptor.ts` — supplies `readAllModuleDescriptors`.
- `scripts/contracts/root-assembly.ts` — supplies `assembleRoot` and `readModuleFragments`.
- `scripts/contracts/client-collections-bundle.ts` — supplies `modulesDeclaringProbes`.
- `scripts/docs/module-catalog.ts` — supplies `readCatalog`, `renderModuleList` and `moduleSidebar`.
- `scripts/modules-on-disk.ts` — supplies `REPO_ROOT`, used to locate the real root OpenAPI file.
- `tests/support/routes.ts` — supplies `routedModulesOf` (imported via the `@tests/routes` alias).

## Notes
- Only pieces that read a module tree run against the scratch tree. The router-guard case uses a virtual registry instead. The real repo's own guard tests are what fail for a real module.
- The `docs/…` strings are checker inputs, not citations (see the `citation-fixture` comment at the top of the file).
