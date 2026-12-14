---
source: tests/unit/scripts/modules/new-module-needs-nothing.test.ts
source_sha256: a4a9ba6a6aa3bdd9cc9a89db84a02518c14f668f2a228a6fb00edd3efc65fb8f
context_sha256: 81d9041bd33166c3634c97bc1916594274ce024c03b50285240e14f050bd38bc
generated_at: 2026-12-14T09:28:11.144966+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/modules/new-module-needs-nothing.test.ts

## Purpose
Asserts the "genericity claim": a new module needs only its own folder under `src/modules`. The test writes a throwaway `widgets` module (plus an existing `feedback` module) into a temp scratch tree, with no registry, root-file edit, or test table, then checks that each table or generator that would otherwise need a hand edit picks the module up automatically.

## Key elements
- `scratch` / `modulesRoot()`: path of the temp repo root (created with `mkdtempSync` in `beforeAll`, removed in `afterAll`) and its `src/modules` folder.
- `write(relative, content)`: writes a file into the scratch tree, creating parent folders.
- `beforeAll` fixture: writes a module descriptor YAML file and an OpenAPI YAML file for each of `feedback` and `widgets`, a `probes.ts` for `widgets`, and two scratch docs pages for `widgets` (a main page and a "deeper" page). These are fixture strings written into the temp tree, not files in the real repo.
- Test group `a module folder alone is enough`, with five cases:
  - **Descriptor**: `readAllModuleDescriptors` returns `feedback` and `widgets`.
  - **Root contract**: `assembleRoot` with `readModuleFragments` on the real `shared/contracts/openapi.root.yaml` yields the `/widgets` and `/widgets/{id}` paths, the `Widgets` tag, and an `x-tagGroups` entry. No `shared` folder appears in the scratch tree.
  - **Client collections**: `modulesDeclaringProbes` returns `['widgets']`.
  - **Docs**: `renderModuleList` outputs the widgets line with its summary and "Deeper" link. `moduleSidebar` yields `Overview`, `Core` and `Demo shop`.
  - **Router guard**: `routedModulesOf` with a virtual registry keeps `widgets`, which has a mount, and drops `headless`, which has none.

## Relationships
- `scripts/contracts/client-collections-bundle.ts`: provides `modulesDeclaringProbes`.
- `scripts/contracts/root-assembly.ts`: provides `assembleRoot` and `readModuleFragments`.
- `scripts/docs/module-catalog.ts`: provides `readCatalog`, `renderModuleList` and `moduleSidebar`.
- `scripts/docs/module-descriptor.ts`: provides `readAllModuleDescriptors`.
- `scripts/modules-on-disk.ts`: provides `REPO_ROOT`, used to locate the real root contract file.
- `tests/support/routes.ts`: provides `routedModulesOf` (imported as `@tests/routes`).

## Notes
- Only the pieces that read a module tree run against the scratch tree. The registry-reading piece (`routedModulesOf`) gets a virtual registry. The file's header says the real repo's own guard tests are what fail for a real module.
- The root-contract case reads the real repo's root YAML, not a scratch copy.
- The first-line `citation-fixture` comment says the `docs/…` strings here are checker inputs, not citations.
