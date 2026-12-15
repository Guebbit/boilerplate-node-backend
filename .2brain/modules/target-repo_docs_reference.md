---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docs/reference/
files: 21
updated: 2026-12-14T14:21:10.885137+00:00
---

# docs/reference/

## Purpose

`docs/reference/` is the lookup section of the docs. Its pages are mostly typed `reference`: short pages meant to be consulted for exact facts, not read start to finish. The exception is `endpoints.md`, which is typed `concept`. The pages cover the project's configuration, data, contracts, errors, limits, vocabulary and operations, plus its scripts and source layout.

## Key parts

- **API surface and behavior**
  - `endpoints.md` (the only `concept` page)
  - `contracts.md`
  - `responses.md`
  - `errors.md`
  - `field-limits.md`
  - `sorting.md`
  - `permission-vocabulary.md`
- **Data and configuration**
  - `data.md`
  - `config.md`
- **Operations and observability**
  - `ops.md`
  - `observability.md`
  - `start.md`
- **Tooling and packages**
  - `scripts.md`
  - `package-scripts.md`
  - `package-dependencies.md`
  - `tests.md`
- **Source layout**
  - `root.md`
  - `src-app.md`
  - `src-infrastructure.md`
  - `src-modules.md`
- **Shared vocabulary**
  - `glossary.md`

The names suggest what each page covers, but the page contents were not available when this was written.

## How it connects

- **`docs/modules/`**: `src-modules.md` and the API pages (`endpoints`, `contracts`, `responses`, `errors`) look like the quick-lookup side of what the per-module docs describe in depth.
- **`docs/operate/`**: `ops.md`, `observability.md`, `config.md`, `start.md` and the script pages are the lookup companions to the operating guides.
- **`docs/understand/`**: `endpoints.md` (a concept page), `glossary.md` and the `src-*` layout pages support the explanatory material there.

These links are inferred from the page names and the module dependency graph.

## Where to start

- `glossary.md`: it defines the project's terms, which makes the other pages easier to read.
- `root.md` and the `src-*.md` pages (`src-app`, `src-infrastructure`, `src-modules`): they give the repository and source layout, so you can find where things live before going into a specific reference page.

## Connected modules
```mermaid
flowchart LR
    m_docs_reference["docs/reference/"]
    m_docs_modules["docs/modules/<br/>22 files"]
    m_docs_operate["docs/operate/<br/>38 files"]
    m_docs_understand["docs/understand/<br/>65 files"]
    m_docs_reference --- m_docs_modules
    m_docs_reference --- m_docs_operate
    m_docs_reference --- m_docs_understand
    style m_docs_reference stroke-width:3px
```

[[target-repo_docs_modules|docs/modules/]] · [[target-repo_docs_operate|docs/operate/]] · [[target-repo_docs_understand|docs/understand/]]

## Files
- `docs/reference/config.md` — type: reference
- `docs/reference/contracts.md` — type: reference
- `docs/reference/data.md` — type: reference
- `docs/reference/endpoints.md` — type: concept
- `docs/reference/errors.md` — type: reference
- `docs/reference/field-limits.md` — type: reference
- `docs/reference/glossary.md` — type: reference
- `docs/reference/observability.md` — type: reference
- `docs/reference/ops.md` — type: reference
- `docs/reference/package-dependencies.md` — type: reference
- `docs/reference/package-scripts.md` — type: reference
- `docs/reference/permission-vocabulary.md` — type: reference
- `docs/reference/responses.md` — type: reference
- `docs/reference/root.md` — type: reference
- `docs/reference/scripts.md` — type: reference
- `docs/reference/sorting.md` — type: reference
- `docs/reference/src-app.md` — type: reference
- `docs/reference/src-infrastructure.md` — type: reference
- `docs/reference/src-modules.md` — type: reference
- `docs/reference/start.md` — type: reference
- `docs/reference/tests.md` — type: reference

---
[[target-repo_INDEX|← target-repo index]]
