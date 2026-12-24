---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: docs/
files: 11
updated: 2026-12-24T23:45:57.120105+00:00
---

# docs/

## Purpose

`docs/` is the source of the documentation site for the "Boilerplate Node Backend", an Express + MongoDB + Mongoose REST boilerplate. The site is built with VitePress. This module holds the site configuration, a small custom theme that renders Mermaid diagrams, and the Markdown pages.

## Key parts

- **`.vitepress/config.mts`**: The VitePress configuration. It sets the site title and description and enables `lastUpdated` timestamps. It also wires up Markdown rendering, Vite bundling, local search, the top nav and the per-section sidebars.
- **`.vitepress/theme/`**: The custom theme.
  - `index.ts` extends the default VitePress theme. It registers `MermaidDiagram` globally and adds click-to-zoom, which opens an enlarged copy of a diagram in a full-screen overlay.
  - `MermaidDiagram.vue` takes diagram source as a prop. It loads Mermaid lazily in the browser, draws the SVG, and redraws when the site switches between light and dark mode.
  - `mermaid-options.ts` holds the shared Mermaid layout settings and brand colors, so all diagrams look consistent. The component adds the theme name and security level on top.
- **`index.md`**: The home page (`layout: home`).
- **`modules/`**: Concept pages: `admin-key.md`, `notes.md`, `site.md` and `start.md`.
- **`build/`**: `contract-fragmentation.md` (a concept page) and `fork-tiers.md` (a reference page).

## How it connects

- The sibling content sections `docs/understand/` and `docs/operate/` sit in the same docs tree. The sidebars and nav in `config.mts` organize the site's sections. I haven't confirmed which paths each sidebar covers.
- `scripts/docs/` and the repository root are listed as dependencies. The files here don't show how they interact, so I can't describe that relationship. Typical candidates are build or generation tooling and the root package scripts.
- `src/infrastructure/adapters/` is also a listed dependency. The documented files don't show the nature of that link. It is likely that pages describe those adapters.

## Where to start

- `docs/.vitepress/config.mts`: It shows the site's structure, nav, sidebars and search setup.
- `docs/.vitepress/theme/index.ts`: It shows how Mermaid diagrams are registered and zoomed. Read this before adding diagrams to a page.

## Connected modules
```mermaid
flowchart LR
    m_docs["docs/"]
    m_docs_operate["docs/operate/<br/>34 files"]
    m_docs_understand["docs/understand/<br/>58 files"]
    m_scripts_docs["scripts/docs/<br/>19 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_docs --- m_docs_operate
    m_docs --- m_docs_understand
    m_docs --- m_scripts_docs
    m_docs --- m_src_infrastructure_adapters
    style m_docs stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_docs_operate|docs/operate/]] · [[boilerplate-node-backend_docs_understand|docs/understand/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]]

## Files
- `docs/.vitepress/config.mts` — This is the VitePress configuration for the "Boilerplate Node Backend" documentation site. It sets the site title and description, enables `lastUpdated` timestamps, and wires up Markdown rendering, Vite bundling, local search, the top nav and the per-section sidebars. The site documents an Express + MongoDB + Mongoose REST boilerplate.
- `docs/.vitepress/theme/MermaidDiagram.vue` — A Vue single-file component that renders one Mermaid diagram on a VitePress docs site. It takes the diagram source as a prop, lazily loads Mermaid in the browser, draws the SVG into a `div.mermaid`, and redraws when the site switches between light and dark mode.
- `docs/.vitepress/theme/index.ts` — VitePress theme entry point. It extends the default VitePress theme, registers the `MermaidDiagram` component globally, and adds a click-to-zoom feature: clicking a rendered Mermaid diagram opens an enlarged copy in a full-screen overlay.
- `docs/.vitepress/theme/mermaid-options.ts` — Exports the shared Mermaid configuration used by every diagram on the documentation site. It centralizes layout settings and brand colors so all diagrams look consistent. `MermaidDiagram.vue` layers the theme name (light or dark) and the security level on top of these options.
- `docs/build/contract-fragmentation.md` — type: concept
- `docs/build/fork-tiers.md` — type: reference
- `docs/index.md` — layout: home
- `docs/modules/admin-key.md` — type: concept
- `docs/modules/notes.md` — type: concept
- `docs/modules/site.md` — type: concept
- `docs/modules/start.md` — type: concept

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
