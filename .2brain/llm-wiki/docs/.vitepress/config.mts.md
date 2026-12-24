---
source: docs/.vitepress/config.mts
source_sha256: 4db2ef20743134e42b3200ca3876bbba3a1ac1e4599f9c833cb1b65034c27131
context_sha256: e6eeb531278f2a5010ec9687b8d8bbd443da349e9efe958b337fcc078be30216
generated_at: 2026-12-24T04:13:47.386486+00:00
model: claude-code:claude-sonnet-5-5
---

# docs/.vitepress/config.mts

## Purpose

This is the VitePress configuration for the "Boilerplate Node Backend" documentation site. It sets the site title and description, enables `lastUpdated` timestamps, and wires up Markdown rendering, Vite bundling, local search, the top nav and the per-section sidebars. The site documents an Express + MongoDB + Mongoose REST boilerplate.

## Key elements

- **Default export (`defineConfig({...})`)**: the whole site config.
- **`mermaidAliases`**: a Vite alias map that points CommonJS-only Mermaid helpers at their ESM builds so `docs:dev` can bundle them. It maps the `dayjs` plugins `advancedFormat`, `customParseFormat` and `isoWeek` to their `dayjs/esm/plugin/*` equivalents. It also maps the `cytoscape` UMD build to its ESM build. It is the same list the retired `vitepress-plugin-mermaid` carried.
- **`markdown.config(md)`**: overrides the markdown-it `fence` rule. A ```` ```mermaid ```` fence renders as `<MermaidDiagram code="…" />`, with the content passed through `encodeURIComponent`. Every other fence goes to the original renderer, or to `self.renderToken` if there is none.
- **`vite.optimizeDeps.include`**: pre-bundles `@braintree/sanitize-url`, `dayjs`, `debug`, `cytoscape-cose-bilkent` and `cytoscape`.
- **`vite.resolve.alias`**: set to `mermaidAliases`.
- **`themeConfig.search`**: uses the `local` provider.
- **`themeConfig.nav`**: Home (`/`), Understand, Build, Modules, Operate and Reference. Each section links to its `/<section>/start` page.
- **`themeConfig.sidebar`**: a map keyed by section path. The `/understand/` sidebar is hand-written and has these groups:
  - Start.
  - The shape.
  - Access.
  - Mechanisms.
  - It also continues past the part of the file shown here.

  It uses nested items with `collapsed: true` for pages that have sub-pages, such as Layers, Modules, Security and Redis Cache.
- **Imports**: `moduleSidebar` and `readCatalog` come from `scripts/docs/module-catalog`.

## Relationships

- **`scripts/docs/module-catalog.ts`**: the config imports `moduleSidebar` and `readCatalog` from it. The Modules section is evidently built from that catalog. The part of the file shown here does not show how they are called.
- **`MermaidDiagram` component**: the fence rule emits this tag. The component must be registered in the theme, but it is not defined in this file.

## Notes

- Mermaid support is wired by hand here, with the fence rule plus aliases. It is no longer done through `vitepress-plugin-mermaid`.
- The aliases and `optimizeDeps.include` entries exist to fix dev-server bundling of Mermaid's dependencies. Keep them in step with the Mermaid version in use.
- The `/understand/` sidebar is maintained by hand, so a new page there needs a manual entry.
