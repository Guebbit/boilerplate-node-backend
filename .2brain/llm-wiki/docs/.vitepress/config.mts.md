---
source: docs/.vitepress/config.mts
source_sha256: 89859bc1abcdd5113c1916d51510bb33af1c606b2ff38c744110a126e6fc1dd0
context_sha256: e6eeb531278f2a5010ec9687b8d8bbd443da349e9efe958b337fcc078be30216
generated_at: 2026-12-14T06:55:26.460282+00:00
model: claude-code:claude-sonnet-5-5
---

# docs/.vitepress/config.mts

## Purpose
VitePress configuration for the "Boilerplate Node Backend" documentation site (an Express + MongoDB + Mongoose REST boilerplate). It sets site metadata, local search, the top nav, per-section sidebars, a custom Mermaid fence renderer, and Vite settings so Mermaid can be bundled in dev.

## Key elements
- **Default export (`defineConfig({...})`)**: the whole site config.
  - `title`, `description`, `lastUpdated: true`.
  - `markdown.config(md)`: overrides the markdown-it `fence` rule. A fence tagged `mermaid` renders as `<MermaidDiagram code="…" />`, with the content passed through `encodeURIComponent`. Every other fence goes to the original renderer, or to `self.renderToken` if there was none.
  - `vite.optimizeDeps.include`: pre-bundles `@braintree/sanitize-url`, `dayjs`, `debug`, `cytoscape-cose-bilkent` and `cytoscape`.
  - `vite.resolve.alias`: set to `mermaidAliases`.
  - `themeConfig.search`: uses the `local` provider.
  - `themeConfig.nav`: Home, Understand, Build, Modules, Operate and Reference. Each links to `/<section>/start`, except Home, which links to `/`.
  - `themeConfig.sidebar`: keyed by path prefix. The visible part defines `/understand/`, with groups such as Start, The shape, Access and Mechanisms. It uses nested items and `collapsed: true` for parent pages that have sub-pages, such as Layers, Modules, Security and Redis Cache.
- **`mermaidAliases`**: maps Mermaid's CommonJS-only helpers to ESM builds (`dayjs/plugin/*.js` to `dayjs/esm/plugin/*`, and the cytoscape UMD build to its ESM build). Its comment says this lets `docs:dev` bundle them, and that the list is the same one the retired `vitepress-plugin-mermaid` carried.

## Relationships
- Imports `moduleSidebar` and `readCatalog` from `scripts/docs/module-catalog.ts`. The visible part of the file doesn't show how they are used. Presumably they generate the sidebar for the `/modules/` section from a catalog, but that is not visible here.
- The `<MermaidDiagram>` component emitted by the fence rule must be registered elsewhere in the theme. That registration is not part of this file.

## Notes
- Most of the file is a hand-written sidebar tree. New pages under `/understand/` need an entry here to show up in the sidebar.
- The `mermaid` fence handling lives in this config, so no Mermaid plugin is needed.
