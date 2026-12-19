---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docs/reference/
files: 21
updated: 2026-12-19T06:41:05.879916+00:00
---

# docs/reference/

## Purpose

`docs/reference/` is the lookup section of the docs. Its pages state facts: configuration, contracts, data, errors, limits, vocabulary, scripts and source layout. They are not tutorials or explanations. Each page is typed `reference`, except `endpoints.md`, which is typed `concept`.

## Key parts

- **API surface and behaviour**
  - `endpoints.md`: the endpoints (typed `concept`).
  - `contracts.md`: the contracts.
  - `responses.md`: responses.
  - `errors.md`: errors.
  - `field-limits.md`: field limits.
  - `sorting.md`: sorting.
  - `permission-vocabulary.md`: permission vocabulary.
- **Data and configuration**
  - `data.md`: data.
  - `config.md`: configuration.
- **Source layout**
  - `root.md`: the repository root.
  - `src-app.md`: `src/app`.
  - `src-infrastructure.md`: `src/infrastructure`.
  - `src-modules.md`: `src/modules`.
  - `tests.md`: tests.
- **Tooling and packages**
  - `package-dependencies.md`: package dependencies.
  - `package-scripts.md`: package scripts.
  - `scripts.md`: scripts.
  - `start.md`: how to start the project.
- **Operations and terminology**
  - `ops.md`: operations.
  - `observability.md`: observability.
  - `glossary.md`: glossary.

These descriptions come from the file names and types. I couldn't read the page contents, so check a page before relying on my summary of it.

## How it connects

The dependency graph links this module to five areas:

- `/` (repository root): the `root.md`, `package-*.md` and `scripts.md` pages most likely describe files at the root.
- `docs/modules/`: the `src-*.md` pages most likely cover the source areas that the per-module docs go into in more detail.
- `docs/operate/`: the `ops.md`, `observability.md`, `config.md` and `start.md` pages most likely give the facts that the operating guides use.
- `docs/understand/` and `docs/understand/defences/`: the explanatory docs. `permission-vocabulary.md`, `errors.md` and `field-limits.md` most likely give them precise terms and limits to refer to.

I couldn't open the pages, so I inferred the links from the file names and the dependency list.

## Where to start

- `glossary.md`: it defines the project's terms, which the other pages use.
- `endpoints.md`: it is the only `concept`-typed page, so it is probably the best overview of the API before you read the `contracts.md`, `responses.md` and `errors.md` details.

## Connected modules
```mermaid
flowchart LR
    m_docs_reference["docs/reference/"]
    m_docs_modules["docs/modules/<br/>22 files"]
    m_docs_operate["docs/operate/<br/>38 files"]
    m_docs_understand["docs/understand/<br/>65 files"]
    m_docs_understand_defences["docs/understand/defences/<br/>21 files"]
    m_docs_reference --- m_docs_modules
    m_docs_reference --- m_docs_operate
    m_docs_reference --- m_docs_understand
    m_docs_reference --- m_docs_understand_defences
    style m_docs_reference stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_docs_modules|docs/modules/]] · [[target-repo_docs_operate|docs/operate/]] · [[target-repo_docs_understand|docs/understand/]] · [[target-repo_docs_understand_defences|docs/understand/defences/]]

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
