---
source: scripts/docs/module-catalog.ts
source_sha256: a65d6b20c715061299cb7a391c9c45f7195a1e2a2e6f3641114a20d060389aca
context_sha256: 03e1c9b4035b581a007b6009271d10c62a0a0f64bcdf4caab08150151387efb9
generated_at: 2026-12-14T07:17:56.780941+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/module-catalog.ts

## Purpose
Builds the module catalogue used by the docs: each module's tier, subdomain, summary and deeper pages, all derived from each module's own descriptor (its `tier:` tag and summary, read through `module-descriptor.ts`) and the Markdown files beside the docs. It feeds both the "Every module" section of `docs/modules/start.md` and the `/modules/` VitePress sidebar. This way a new module appears in the right place by declaring a `tier:` and a summary, with no hand-kept list of names. Everything is pure except `readCatalog`, which does the only disk read, so tests can drive the rest with a virtual module list.

## Key elements
- `readCatalog(modulesRoot, pagesRoot)`: reads all descriptors via `readAllModuleDescriptors` and lists the `.md` stems in `pagesRoot` (if it exists). Returns one `CatalogEntry` per module with its tier (via `tierOf`), subdomain, summary and pages. A page's title is its first `# ` heading, falling back to the stem.
- `pageOwner(stem, names)`: returns the module a page belongs to, choosing the longest module name that the stem starts with as `<name>-`. It returns `undefined` if the stem is itself a module name or matches no module. For example, `shop-tasks-notices` goes to `shop-tasks`, not `shop`.
- `renderModuleList(entries)`: renders Markdown for `start.md`, with one `###` section per tier (heading and blurb), then one bullet per module with its link, summary and "Deeper:" page links. Empty tiers are skipped.
- `moduleSidebar(entries)`: returns `SidebarSection[]` with an "Overview" section (`/modules/start`), then one non-collapsed section per non-empty tier. Each module becomes an item, with its deeper pages as child items.
- Types: `CatalogEntry`, `CatalogPage`, `SidebarItem`, `SidebarSection`.
- `TIER_HEADINGS` (internal): the tier order and wording: `empty`, `core`, `shop`.

## Relationships
- `module-descriptor.ts` supplies `readAllModuleDescriptors`, `tierOf` and the `ModuleDescriptor` and `Tier` types.
- `docs/.vitepress/config.mts` consumes the catalogue for the `/modules/` sidebar. The file's header says this, and `moduleSidebar` returns the sidebar's shape.
- `generate-module-graph.ts` is a sibling docs script. The file's content doesn't show how the two interact.
- `tests/unit/scripts/docs/module-catalog.test.ts` tests this file. The header notes that its pure functions can be driven with a virtual module list.
- `tests/unit/scripts/modules/new-module-needs-nothing.test.ts` is a related test. Its content isn't shown here, but it sits with the "new module needs nothing else" idea in the header.

## Notes
- Module entries are sorted alphabetically within a tier. `readCatalog` follows the descriptor order and `inTier` re-sorts with `localeCompare`.
- Page association depends only on the `<module>-<topic>.md` naming convention. A page whose stem is itself a module name belongs to that module, even if it also starts with a shorter module's name plus a hyphen. For example, a page named after a module called `api-keys` is not treated as a deeper page of a module called `api`.
- Tier order is fixed in `TIER_HEADINGS`: `empty`, then `core`, then the demo `shop`. A tier missing from that list would not be rendered in either output.
- The `shop` blurb states that nothing in the core may depend on the shop tier.
