---
source: docs/.vitepress/config.mts
source_sha256: 2ea30d8fac13528e41309b95c3e1e3912d4e277e69574d900eaf12683af75519
context_sha256: e6eeb531278f2a5010ec9687b8d8bbd443da349e9efe958b337fcc078be30216
generated_at: 2026-12-24T23:26:06.189158+00:00
model: claude-code:claude-sonnet-5-5
---

# docs/.vitepress/config.mts

## Purpose
VitePress configuration for the "Boilerplate Node Backend" docs site (an Express + MongoDB + Mongoose REST boilerplate). It sets the site metadata, the top nav, the per-section sidebars, a Mermaid fence renderer, and the Vite settings that let Mermaid bundle under `docs:dev`.

## Key elements
- **Default export (`defineConfig(...)`)**: the whole site config.
  - `title`, `description` and `lastUpdated: true`.
  - `markdown.config(md)`: overrides the markdown-it `fence` rule. A ```` ```mermaid ```` fence becomes `<MermaidDiagram code="..." />`, with the content passed through `encodeURIComponent`. Any other fence goes to the original renderer, or to `self.renderToken` if there was none.
  - `vite.optimizeDeps.include`: pre-bundles `@braintree/sanitize-url`, `dayjs`, `debug`, `cytoscape-cose-bilkent` and `cytoscape`.
  - `vite.resolve.alias`: set to `mermaidAliases`.
  - `themeConfig.search`: uses the `local` provider.
  - `themeConfig.nav`: Home (`/`), Understand, Build, Modules, Operate and Reference. Each of the last five links to its `/<section>/start` page.
  - `themeConfig.sidebar`: hand-written sidebars keyed by path prefix. The visible part is `/understand/`, with groups Start, The shape, Access and Mechanisms. Many entries are collapsed and nest sub-pages, for example Layers, Modules, DDD, Request Flow, Write Methods, Authorization, Security and Redis Cache.
- **`mermaidAliases`**: maps Mermaid's CommonJS-only helpers to their ESM builds. These are `dayjs/plugin/*` (advancedFormat, customParseFormat, isoWeek), which point to `dayjs/esm/plugin/*`, and the cytoscape UMD bundle, which points to the cytoscape ESM bundle. These are npm package paths, not files in this repository. The comment says the list is the same one the retired `vitepress-plugin-mermaid` carried.

## Relationships
- Imports `moduleSidebar` and `readCatalog` from `scripts/docs/module-catalog.ts`. The visible part of the file doesn't show how they are used. Presumably they build the Modules sidebar from a module catalog, but that part of the file isn't visible here.
- The `<MermaidDiagram>` component that the fence rule emits must be registered elsewhere in the theme. It isn't defined in this file.

## Notes
- Mermaid support is wired by hand (fence rule, aliases and `optimizeDeps`) instead of through `vitepress-plugin-mermaid`.
- The `/understand/` sidebar is maintained by hand, so new pages need an entry there to show up in the sidebar.
