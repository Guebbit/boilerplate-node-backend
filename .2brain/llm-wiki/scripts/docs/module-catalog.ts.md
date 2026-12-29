---
source: scripts/docs/module-catalog.ts
source_sha256: 8a82d97a41681bad57e864d66751f602d18b447e4eafbbfeb26a697b64afda18
context_sha256: 7cd6451841cb97d5a625036fa5497160abfcb3f54b6a4a9e959361065846bd35
generated_at: 2026-12-29T05:53:33.859383+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/module-catalog.ts

## Purpose
Builds the module catalogue: each module's place in the docs, derived from its own `module.yaml` descriptor and the Markdown pages beside it. It feeds the module map, the "Every module" section of `docs/modules/start.md`, and the `/modules/` VitePress sidebar. A new module shows up in the list and sidebar by declaring a `tier:` and a summary. The map places it using its optional `floor:`. Everything is pure except `readCatalog`, the single disk read, so tests can drive the rest with a virtual module list.

## Key elements
- `CatalogPage` / `CatalogEntry`: the data shapes. A page is `{stem, title}`. An entry is `{name, tier, subdomain, floor?, summary, pages}`.
- `readCatalog(modulesRoot, pagesRoot)`: reads all descriptors, lists `*.md` stems in `pagesRoot` (empty if the directory is missing), and returns one entry per module. Each page title is the file's first `# ` heading, falling back to the stem.
- `pageOwner(stem, names)`: returns the module that owns a page stem. It picks the longest module name that the stem starts with as `<name>-`. It returns `undefined` if the stem is itself a module name or matches nothing. For example, `shop-tasks-notices` goes to `shop-tasks`, not `shop`.
- `renderModuleList(entries)`: renders Markdown for the "Every module" block. It has one `###` section per tier, each with a blurb, then one bullet per module. Each bullet has a link, the summary, and a "Deeper:" list of its pages. Empty tiers are skipped.
- `moduleSidebar(entries)`: returns `SidebarSection[]`. It starts with an "Overview" section linking `/modules/start`. After that comes one non-collapsed section per non-empty tier. Each module is an item, and its deeper pages are nested child items.
- `SidebarItem` / `SidebarSection`: the VitePress sidebar types.
- `TIER_HEADINGS` (private): the tier order and wording, `empty`, then `core`, then `shop` ("Demo shop").

## Relationships
- Imports `readAllModuleDescriptors`, `tierOf`, and the `Floor`, `ModuleDescriptor` and `Tier` types from `./module-descriptor`. That file is where the descriptor data and tier logic come from.
- Its header names the module map as a consumer, along with `docs/modules/start.md` and `docs/.vitepress/config.mts`. `module-map.ts` and `generate-module-graph.ts` are graph neighbors, but this file's content doesn't show how they call it.
- Tested by `tests/unit/scripts/docs/module-catalog.test.ts`. `module-map.test.ts` and `new-module-needs-nothing.test.ts` are also neighbors in the graph.

## Notes
- Within a tier, entries are sorted by `localeCompare` on name. `readCatalog` itself returns them in descriptor order, which its doc comment calls alphabetical.
- A page only counts as a module's deeper page if the stem is not itself a module name. For example, `api-keys.md` belongs to `api-keys`, not to a module called `api`.
- The `core` and `shop` blurbs say the core must not depend on the shop. Modules whose tier is not in `TIER_HEADINGS` would not be rendered in the list or the sidebar.
