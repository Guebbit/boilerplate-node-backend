---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: docs/reference/
files: 20
updated: 2026-12-14T09:36:28.332867+00:00
---

# docs/reference/

## Purpose

`docs/reference/` is the look-it-up section of the docs. It is a map, not a theory section. It covers the repository's folders, the HTTP API's conventions, and the tooling lists an API reader or operator keeps open. Pages point to the `understand` and `build` sections for explanations instead of repeating them.

## Key parts

- **Index:** `start.md` holds a mermaid map of the repo and three tables linking every other page. It also says that a commit adding, moving or removing a folder must update the matching row.
- **Folder maps:**
  - `root.md` covers the root-level configs and tool entry points.
  - `src-app.md` covers `src/app/`, `src/kernel/` and the other entry and supporting directories of `src/`.
  - `src-infrastructure.md` covers the bottom-tier substrate.
  - `src-modules.md` explains the shared file shapes every domain module is built from.
  - `data.md` covers `scripts/db/` and `scenarios/`. It splits schema from data: `db:sync` owns schema and `scenario:apply` owns data.
  - `scripts.md` covers `scripts/` and the git hooks.
  - `tests.md` lists the test suites.
  - `ops.md` covers Docker images, CI, observability, templates and public files.
- **API conventions:**
  - `endpoints.md` is the only `concept` page. It explains why each domain's routes are shaped as they are.
  - `config.md` covers `GET /config`, the public boot answer.
  - `responses.md` covers success bodies, which have no wrapper.
  - `errors.md` covers RFC 9457 problem details.
  - `sorting.md` covers the `sort` parameter.
  - `field-limits.md` covers the `maxLength` every string field declares.
  - `contracts.md` covers how `openapi.yaml` and `asyncapi.yaml` are bundled from a root preamble plus one fragment per module.
- **Vocabulary and tooling lookups:**
  - `glossary.md` defines terms as each module uses them.
  - `permission-vocabulary.md` covers the generated, closed permission lists.
  - `package-scripts.md` groups every `npm run` by job.
  - `package-dependencies.md` says what each dependency is for.

## How it connects

- **`docs/understand/`:** reference pages defer to it for the ideas behind the rows. `src-app.md` tells readers to read the Architecture page first, and `start.md` links to the Reading Path. Pages also link to `understand` topics such as runtime, RabbitMQ, security, MongoDB and the outbox.
- **`docs/operate/`:** the operational pages are linked from the tooling and infrastructure lookups.
  - `ops.md` links to `prometheus` and `backups`.
  - `src-infrastructure.md` links to `winston`, `health-checks` and `configuration`.
  - `package-scripts.md` links to `key-rotation`, `deploy-and-rollback`, `deployment-hardening`, `dependency-drill`, `health-checks`, `configuration` and `backups`.
- **`docs/build/`:** this section is not in the listed dependencies, but it is the most-linked target. Examples are the testing, regenerating, contract-fragmentation and Docker pages.

## Where to start

- `start.md`: the index, with the repo map and links to every other page.
- `src-modules.md`: next, if you are about to read code. It explains the file shapes that make up most of the repository.

## Connected modules
```mermaid
flowchart LR
    m_docs_reference["docs/reference/"]
    m_docs_operate["docs/operate/<br/>34 files"]
    m_docs_understand["docs/understand/<br/>58 files"]
    m_docs_reference --- m_docs_operate
    m_docs_reference --- m_docs_understand
    style m_docs_reference stroke-width:3px
```

[[target-repo_docs_operate|docs/operate/]] · [[target-repo_docs_understand|docs/understand/]]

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
