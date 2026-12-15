---
source: docs/.vitepress/config.mts
source_sha256: 8697c4936f13ffb0d87c969c5f5c949a65255318fd36d2ab8ad0e686945b52fb
context_sha256: e6eeb531278f2a5010ec9687b8d8bbd443da349e9efe958b337fcc078be30216
generated_at: 2026-12-14T09:43:54.573163+00:00
model: claude-code:claude-sonnet-5-5
---

# docs/.vitepress/config.mts

## Purpose

VitePress configuration for the "Boilerplate Node Backend" documentation site (an "ADHD-friendly" guide to the Express + MongoDB + Mongoose REST boilerplate). It defines the site metadata, the Mermaid fence rendering, Vite bundling fixes, the top navigation and the per-section sidebars.

## Key elements

- **`mermaidAliases`**: a Vite alias map that points Mermaid's CommonJS-only helpers (three `dayjs/plugin/*.js` entries, plus a `cytoscape` UMD build entry) at their ESM builds so `docs:dev` can bundle them. It carries the same list as the retired `vitepress-plugin-mermaid`.
- **Default export (`defineConfig`)**: the site configuration.
  - `title`, `description` and `lastUpdated: true`.
  - `markdown.config(md)`: overrides markdown-it's `fence` rule. A ```` ```mermaid ```` fence becomes `<MermaidDiagram code="…" />`, with the diagram source passed through `encodeURIComponent`. Any other fence goes to the original renderer, or to `self.renderToken` if none exists.
  - `vite.optimizeDeps.include`: pre-bundles `@braintree/sanitize-url`, `dayjs`, `debug`, `cytoscape-cose-bilkent` and `cytoscape`.
  - `vite.resolve.alias`: set to `mermaidAliases`.
  - `themeConfig.search`: uses the `local` provider.
  - `themeConfig.nav`: Home, Understand, Build, Modules, Operate and Reference. Each section links to its `/<section>/start` page, and Home links to `/`.
  - `themeConfig.sidebar`: keyed by section path. The visible `/understand/` sidebar is written out by hand, with groups such as Start, The shape, Access and Mechanisms. Many entries are `collapsed: true` parents with child pages.

## Relationships

- Imports `moduleSidebar` and `readCatalog` from `scripts/docs/module-catalog.ts`. They are presumably used to build the Modules section's sidebar from a module catalog. The visible part of the file does not show how they are called.
- Refers to a `MermaidDiagram` component by name in the generated HTML. The component is not defined here and must be registered by the theme.

## Notes

- The `/understand/` sidebar is hand-maintained. Adding a page means adding a link entry here.
- Mermaid rendering happens client-side. The fence rule only emits the component tag and does not render the diagram at build time.
