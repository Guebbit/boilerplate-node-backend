---
source: scripts/docs/module-catalog.ts
source_sha256: 8a82d97a41681bad57e864d66751f602d18b447e4eafbbfeb26a697b64afda18
context_sha256: 7cd6451841cb97d5a625036fa5497160abfcb3f54b6a4a9e959361065846bd35
generated_at: 2026-12-29T05:07:10.111707+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/module-catalog.ts

## Purpose
Builds the module catalogue: each module's place in the docs, derived from its `module.yaml` descriptor and the Markdown pages beside it. It feeds the module map, the "Every module" section of `docs/modules/start.md`, and the `/modules/` sidebar in `docs/.vitepress/config.mts`. Apart from `readCatalog` (the one disk read), everything is pure, so tests can drive it with a virtual module list.

## Key elements
- `CatalogEntry` / `CatalogPage`: the data shapes. An entry has `name`, `tier`, `subdomain`, optional `floor`, `summary` and `pages`. A page has a `stem` (also its URL under `/modules/`) and a `title`.
- `readCatalog(modulesRoot, pagesRoot)`: reads all descriptors with `readAllModuleDescriptors`, lists the `.md` stems in `pagesRoot` (if it exists), and returns one entry per module with its deeper pages attached. Entries come out in descriptor order, described in the code as alphabetical. Tier comes from `tierOf(descriptor)`.
- `pageOwner(stem, names)`: returns the module that owns a page stem. It picks the longest module name that the stem starts with, followed by `-`. It returns `undefined` if the stem is itself a module name or matches no module.
- `renderModuleList(entries)`: renders the Markdown for the "Every module" block. It has one `###` section per non-empty tier, each with a blurb and a bullet per module (link, summary, and a "Deeper:" list of pages).
- `moduleSidebar(entries)`: returns the VitePress `/modules/` sidebar as `SidebarSection[]`. It starts with an "Overview" section linking to `/modules/start`, then one non-collapsed section per non-empty tier. Each module is an item, with its deeper pages as child items.
- `SidebarItem` / `SidebarSection`: the sidebar types.
- `TIER_HEADINGS` (not exported): the tier order (`empty`, `core`, `shop`) with each tier's heading and blurb. Both renderers use it.

## Relationships
- `module-descriptor.ts`: supplies `readAllModuleDescriptors`, `tierOf` and the `Floor`, `ModuleDescriptor` and `Tier` types. The catalogue is built from them.
- `module-map.ts` and `generate-module-graph.ts`: the header names the module map as a consumer. The map places modules using the optional `floor`. These two files are listed as graph neighbours of this one.
- `tests/unit/scripts/docs/module-catalog.test.ts`: tests this file, using a virtual module list for the pure parts.
- `tests/unit/scripts/docs/module-map.test.ts` and `tests/unit/scripts/modules/new-module-needs-nothing.test.ts`: related tests in the dependency graph. The header says a new module appears in the docs by declaring a tier and a summary.

## Notes
- Page ownership is by name prefix, and the longest matching module name wins. A page stem such as `shop-tasks-notices` would belong to a module `shop-tasks` rather than `shop`. A page like `api-keys.md` belongs to the module `api-keys`, not to a module called `api`.
- A page's title is its first `# ` heading, falling back to the file stem.
- A tier with no modules is omitted from both the Markdown list and the sidebar.
- A module's own page is assumed to be `./<name>.md`. The renderers do not check that it exists.
