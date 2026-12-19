---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docs/reference/
files: 20
updated: 2026-12-19T04:52:28.086618+00:00
---

# docs/reference/

## Purpose

`docs/reference/` is the lookup section of the documentation. Its pages are meant to be consulted for specific facts, not read start to finish. They cover the project's configuration, API contracts, data, errors, limits, vocabulary, and the layout of the source tree and tooling. The pages are typed `reference`, except `endpoints.md`, which is typed `concept`.

I couldn't read the page contents (the directory isn't on disk in this environment). This page is based on the file names and their documented types only.

## Key parts

- **API surface**
  - `endpoints.md` is the one `concept` page.
  - `contracts.md`, `responses.md`, `errors.md`, `sorting.md` and `field-limits.md` cover contracts, responses, errors, sorting and field limits.
  - `permission-vocabulary.md` covers permission terms.
- **Configuration and data**
  - `config.md` covers configuration.
  - `data.md` covers data.
- **Source layout maps**
  - `root.md` covers the repository root.
  - `src-app.md`, `src-infrastructure.md` and `src-modules.md` cover parts of `src/`.
  - `tests.md` covers the tests.
- **Tooling and operations**
  - `scripts.md` and `package-scripts.md` cover scripts.
  - `package-dependencies.md` covers package dependencies.
  - `start.md` and `ops.md` cover starting and operating the project.
- **Shared language**
  - `glossary.md` defines terms used across the docs.

## How it connects

- **`/` (repository root):** `root.md`, the `src-*.md` pages, `tests.md`, `scripts.md`, `package-scripts.md` and `package-dependencies.md` describe things in the repository itself. They are reference-style maps of the root files and source tree.
- **`docs/operate/`:** `ops.md`, `start.md` and `config.md` are the likely lookup counterparts to the operating guides there. This pairing is inferred from the names.
- **`docs/understand/` and `docs/understand/defences/`:** `endpoints.md` (a concept page), `permission-vocabulary.md`, `errors.md` and `field-limits.md` probably support the explanatory material there, including the defences pages. This is also inferred from the names. The dependency graph shows the connection, but I haven't confirmed which pages link to which.

## Where to start

- `glossary.md`, for the project's terms before you read other pages.
- `root.md`, for an orientation to the repository layout. Then follow into `src-app.md`, `src-infrastructure.md` and `src-modules.md` as needed.

## Connected modules
```mermaid
flowchart LR
    m_docs_reference["docs/reference/"]
    m_docs_operate["docs/operate/<br/>34 files"]
    m_docs_understand["docs/understand/<br/>58 files"]
    m_docs_understand_defences["docs/understand/defences/<br/>20 files"]
    m_docs_reference --- m_docs_operate
    m_docs_reference --- m_docs_understand
    m_docs_reference --- m_docs_understand_defences
    style m_docs_reference stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_docs_operate|docs/operate/]] · [[target-repo_docs_understand|docs/understand/]] · [[target-repo_docs_understand_defences|docs/understand/defences/]]

## Files
- `docs/reference/config.md` — type: reference
- `docs/reference/contracts.md` — type: reference
- `docs/reference/data.md` — type: reference
- `docs/reference/endpoints.md` — type: concept
- `docs/reference/errors.md` — type: reference
- `docs/reference/field-limits.md` — type: reference
- `docs/reference/glossary.md` — type: reference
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
