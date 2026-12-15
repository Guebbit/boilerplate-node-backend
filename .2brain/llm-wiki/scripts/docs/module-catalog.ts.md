---
source: scripts/docs/module-catalog.ts
source_sha256: a65d6b20c715061299cb7a391c9c45f7195a1e2a2e6f3641114a20d060389aca
context_sha256: 03e1c9b4035b581a007b6009271d10c62a0a0f64bcdf4caab08150151387efb9
generated_at: 2026-12-14T10:07:29.804636+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/module-catalog.ts

## Purpose
Builds the module catalogue used by the docs: each module's tier, subdomain, summary, and deeper pages, all derived from `module.yaml` descriptors and the Markdown files in `docs/modules`. It feeds both the "Every module" section of `docs/modules/start.md` and the `/modules/` VitePress sidebar. This means a new module appears in the right place just by declaring a tier and a summary. Everything is pure except `readCatalog`, which does the disk reads, so tests can drive the rest with a virtual module list.

## Key elements
- `CatalogPage`, `CatalogEntry`: types for a deeper page (`stem`, `title`) and a module entry (`name`, `tier`, `subdomain`, `summary`, `pages`).
- `TIER_HEADINGS` (private): the tier presentation order and text, `empty`, then `core`, then `shop` ("Demo shop"), each with a heading and blurb.
- `pageOwner(stem, names)`: returns the module that owns a page stem. The owner is the longest module name that the stem starts with, followed by `-`. It returns `undefined` if the stem is itself a module name or matches no module. For example, `shop-tasks-notices` goes to `shop-tasks`, not `shop`.
- `readCatalog(modulesRoot, pagesRoot)`: reads all descriptors, lists `*.md` stems in `pagesRoot` (sorted, and tolerates the directory being absent), and returns one `CatalogEntry` per module. Page titles come from each file's first `# ` heading, falling back to the stem.
- `renderModuleList(entries)`: renders Markdown with a `###` section per non-empty tier. Each module is a bullet with a link, its summary, and a "Deeper:" list of its pages.
- `moduleSidebar(entries)`: returns `SidebarSection[]`. It has an "Overview" section linking `/modules/start`, then one non-collapsed section per non-empty tier. Each module is an item, with its deeper pages as child items.
- `SidebarItem`, `SidebarSection`: sidebar shape types.

## Relationships
- Imports `readAllModuleDescriptors`, `tierOf`, `ModuleDescriptor` and `Tier` from `scripts/docs/module-descriptor.ts`. Tier and subdomain data come from there.
- `docs/.vitepress/config.mts` consumes the catalogue for the `/modules/` sidebar, per the module doc comment.
- `scripts/docs/generate-module-graph.ts` is a graph neighbor. The file content doesn't show how the two interact.
- `tests/unit/scripts/docs/module-catalog.test.ts` tests this file. The file says its pure functions can be driven by a virtual module list.
- `tests/unit/scripts/modules/new-module-needs-nothing.test.ts` is a graph neighbor. The file content doesn't show how it relates.

## Notes
- Entries from `readCatalog` follow descriptor order from `readAllModuleDescriptors`. The "alphabetical" claim in its doc comment is not enforced there. The render and sidebar functions do sort by name per tier.
- Entries in a tier that has no members are skipped, so the docs never show an empty section.
- A module's own page (for example `api-keys.md`) is never treated as a deeper page of a shorter-named module (`api`).
- Tiers missing from `TIER_HEADINGS` would not be rendered in either output.
