---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: scripts/docs/
files: 20
updated: 2026-12-29T05:30:37.194459+00:00
---

# scripts/docs/

## Purpose

`scripts/docs/` keeps the documentation honest. It has two kinds of tooling. Checkers fail the build when a docs page, a source comment or a registry makes a claim the repo no longer supports, such as a dead file path, a dead `docs/…` link, a nonexistent `npm run` script or a bad front-matter value. Generators derive tables, diagrams and registry files from code or declarations and write them into hand-written pages between marker comments. Generated blocks are committed, so any change to them appears as a reviewable diff. Most generators take `--check` to report drift instead of writing, and `complete` runs them in that mode.

## Key parts

- **Reference checkers**
  - `check-references.ts` is the CLI behind `npm run check`. It verifies that paths in inline code spans of `docs/**/*.md` exist, and it enforces minimum-size floors so an empty sweep can't pass.
  - `audit-citations.ts` does the same for paths cited in audit skills and registries under `scripts/audit/**`. It also resolves citations against the paired frontend's tree.
  - `code-citations.ts` checks `docs/…` links cited outside `docs/`. The page must be tracked and any `#anchor` must be a real heading.
  - `document-facts.ts` is pure and checks `npm run <x>` citations and front-matter `type` and `audience`.
  - `repo-references.ts` holds the shared path-existence primitives. `check-references.ts` and the `local/comment-links` ESLint rule both use it.
- **Marker-block generators**
  - `marker-block.ts` is the shared write-or-report logic. It replaces the content between `<!-- name:start -->` and `<!-- name:end -->` markers, formats it with prettier, and then writes it or reports drift.
  - `generate-audit-actions.ts` writes the audit action table in `events-and-logging.md`.
  - `generate-rate-limit-budgets.ts` writes the rate-limit table in `security.md`.
  - `generate-role-matrix.ts` writes the effective role matrix in `authorization.md` and the per-module "who can do what" tables.
  - `generate-dependency-map.ts` writes the tables in `package-dependencies.md`. The hand-kept package families and purposes live in `dependency-groups.ts`.
- **Module catalogue and graph**
  - `module-descriptor.ts` is the typed zod reader for each `module.yaml`.
  - `module-catalog.ts` builds the catalogue from descriptors and the Markdown pages beside them. It feeds the module map, the "Every module" section and the `/modules/` sidebar.
  - `module-map.ts` is the pure renderer for the module map and "reach" table.
  - `generate-module-graph.ts` builds the map in `docs/modules/start.md` and a neighbourhood diagram on each module page. It uses the `dependency-cruiser` import graph and `onDomainEvent` subscriptions.
- **Registry and job generators** (run through `npm run regenerate`)
  - `module-registry.ts` renders `src/modules.ts` from the `src/modules/*` folders that contain a `module.ts`. `generate-module-registry.ts` is its CLI.
  - `generate-scenario-registries.ts` rebuilds the two scenario registries, using `scripts/scaffold/scenario-registry.ts`.
  - `generate-jobs.ts` writes `docker/crontab`, `k8s/base/crontab` and the jobs table in `docs/reference/ops.md` from one set of job declarations. `jobs-render.ts` holds the pure text rendering.

## How it connects

- **`scripts/scaffold/`**: `generate-scenario-registries.ts` reuses its scenario-registry logic.
- **`scripts/eslint/`**: `repo-references.ts` is shared with the `local/comment-links` rule. The `.ts` comment policy lives in `scripts/eslint/comment-links.ts`.
- **`scripts/pairing/`**: the citation checkers resolve citations that point at the paired frontend repo.
- **`scripts/contracts/`**: `npm run check:contracts` runs `generate-jobs.ts --check`.
- **`src/`**, **`src/kernel/`** and **`src/app/`**: the generators read module manifests, `module.yaml` descriptors and `src/modules/*`. They write `src/modules.ts`.
- **`src/infrastructure/*`** (config, http, observability, adapters, surfaces) and **`src/types/`**: the generators read data these modules define, such as `INFRASTRUCTURE_RATE_LIMITS`, audit actions and role definitions. The generators emit that data into the docs.
- **Repository root**: the generators read and write `docs/**`, `docker/crontab`, `k8s/base/crontab` and `package.json`, and the VitePress config consumes the catalogue.

## Where to start

- `check-references.ts` is the main checker entry. It shows how the pieces (`repo-references.ts`, `document-facts.ts`, `audit-citations.ts`) are wired together.
- `marker-block.ts` is the shared write-or-report mechanism behind most generators. Read it before any `generate-*.ts` file.

## Connected modules
```mermaid
flowchart LR
    m_scripts_docs["scripts/docs/"]
    m_scripts["scripts/<br/>22 files"]
    m_scripts_contracts["scripts/contracts/<br/>47 files"]
    m_scripts_eslint["scripts/eslint/<br/>7 files"]
    m_scripts_pairing["scripts/pairing/<br/>6 files"]
    m_scripts_scaffold["scripts/scaffold/<br/>10 files"]
    m_src["src/<br/>10 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_surfaces["src/infrastructure/surfaces/<br/>6 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_types["src/types/<br/>5 files"]
    m_scripts_docs --- m_scripts
    m_scripts_docs --- m_scripts_contracts
    m_scripts_docs --- m_scripts_eslint
    m_scripts_docs --- m_scripts_pairing
    m_scripts_docs --- m_scripts_scaffold
    m_scripts_docs --- m_src
    m_scripts_docs --- m_src_app
    m_scripts_docs --- m_src_infrastructure_adapters
    m_scripts_docs --- m_src_infrastructure_config
    m_scripts_docs --- m_src_infrastructure_http
    m_scripts_docs --- m_src_infrastructure_observability
    m_scripts_docs --- m_src_infrastructure_surfaces
    m_scripts_docs --- m_src_kernel
    m_scripts_docs --- m_src_types
    style m_scripts_docs stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_eslint|scripts/eslint/]] · [[boilerplate-node-backend_scripts_pairing|scripts/pairing/]] · [[boilerplate-node-backend_scripts_scaffold|scripts/scaffold/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_surfaces|src/infrastructure/surfaces/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_types|src/types/]]

## Files
- `scripts/docs/audit-citations.ts` — Checks that repo paths cited in a tier's audit skills (markdown) and registries (YAML) under `scripts/audit/**` actually exist. It is the audit half of `check-references.ts`. It resolves each cited path against this tier's tree, or against the paired frontend's tree when the citation targets the frontend. It returns the number of claims read and the dead ones.
- `scripts/docs/check-references.ts` — A CLI (`tsx`, run via `npm run check`) that sweeps the docs pages (`docs/**/*.md`) and verifies that every file path they claim in inline code spans actually exists. `docs:build` only fails on dead links. This script fails on dead factual claims. It also enforces minimum-size floors so a sweep that silently reads nothing can't report a clean tree.
- `scripts/docs/code-citations.ts` — Finds dead `docs/…` links cited *outside* `docs/` — in source, tests, scripts, configs, root docs, YAML and `.env-example`. It resolves citations the way `check-references.ts` resolves a page's own citations. It checks that the cited page is tracked and that any `#anchor` is a heading of that page. It does not judge wording, coverage or citation count.
- `scripts/docs/dependency-groups.ts` — Holds the hand-maintained half of `docs/reference/package-dependencies.md`. It records which family each npm package belongs to, why it is there, and where to read more. Which packages exist and who imports them is derived by `./generate-dependency-map.ts`, so none of that is typed here. Patterns come first (`@opentelemetry/*`, `@types/*`), then exact names.
- `scripts/docs/document-facts.ts` — Pure, text-in/findings-out checks for facts a docs page states about `package.json`. It verifies that every `npm run <x>` a page cites is a real script, and that every page opens with a valid front-matter `type` and `audience`. It does no I/O itself; `check-references.ts` supplies the pages and script names and reports the results.
- `scripts/docs/generate-audit-actions.ts` — A `tsx` script that generates the audit action reference table in `docs/understand/events-and-logging.md`. It rewrites only the block between `<!-- audit-actions:start -->` and `<!-- audit-actions:end -->` and leaves the surrounding prose alone. Because the table is committed and reviewed, a renamed or added action shows up as a diff, so the page acts as the regression guard for the audit vocabulary. With `--check` it reports drift instead of writing, and `complete` runs it in that mode.
- `scripts/docs/generate-dependency-map.ts` — A `tsx` script that generates the two tables in `docs/reference/package-dependencies.md`. It lists every `package.json` dependency, grouped by purpose. Packages that no hand-kept group claims are listed under the single module that imports them. The generator rewrites only the content between marker comments and leaves the surrounding prose alone. With `--check` it reports drift instead of writing, and `complete` runs it that way. The package list and the importers are derived by scanning source. Group membership and one-line purposes are hand-kept in `scripts/docs/dependency-groups.ts`.
- `scripts/docs/generate-jobs.ts` — A CLI script (run as a step of `npm run regenerate`) that derives everything that depends on declared jobs from a single source: the `docker/crontab`, its Kubernetes copy `k8s/base/crontab`, and the jobs table in `docs/reference/ops.md`. Jobs are declared once and written to three places, so a hand-maintained schedule can't be missed and silently never run. With `--check` it reports drift instead of writing, which is what `npm run check:contracts` uses.
- `scripts/docs/generate-module-graph.ts` — A `tsx` script that generates the module map and grouped module list in `docs/modules/start.md`, plus one neighbourhood diagram per module page. The diagrams are built from the real import graph (via `dependency-cruiser`) and from `onDomainEvent` subscriptions. This replaces a hand-drawn graph that would silently go stale. With `--check` it only verifies the blocks and fails if they have drifted. The header says this check runs in `complete`.
- `scripts/docs/generate-module-registry.ts` — A small `tsx` CLI entry point behind `npm run regenerate`. It produces the generated module registry file, `modules.generated.ts`, from the module folders on disk. With `--check`, it reports drift instead of writing.
- `scripts/docs/generate-rate-limit-budgets.ts` — A `tsx` script that generates the rate-limit budget table in `docs/understand/security.md`. It reads `RateLimitBudget` data from every enabled module's manifest, plus `INFRASTRUCTURE_RATE_LIMITS`, and rewrites the block between marker comments. It exists so the doc can't silently go stale when a budget's default, window or env var changes in code. Prose outside the markers is left untouched.
- `scripts/docs/generate-role-matrix.ts` — A `tsx` script that generates the *effective* role matrix in `docs/understand/authorization.md`. It also generates the "who can do what" table on each module's own docs page. Output goes between marker comments, and the prose around the markers is left alone. With `--check` it reports drift instead of rewriting, which is what `complete` runs. Hand-derivation of these tables is unreliable, because `admin` holds many tenant sets by name and every signed-in caller is a customer first.
- `scripts/docs/generate-scenario-registries.ts` — A small `tsx` CLI script behind `npm run regenerate`. It rebuilds the two scenario registries from the file tree, using the logic in `scripts/scaffold/scenario-registry.ts`. With `--check` it only reports drift instead of writing; this is the mode that `complete` runs.
- `scripts/docs/jobs-render.ts` — Pure text-rendering helpers that turn job declarations (`JobDeclaration`) into two artifacts: the `docker/crontab` file and the jobs table on the ops page. It does no file I/O, so tests can check the output against the declarations directly. `generate-jobs.ts` is what writes the results to disk.
- `scripts/docs/marker-block.ts` — Shared write-or-report logic for doc generators that keep a generated block between `<!-- name:start -->` / `<!-- name:end -->` markers inside an otherwise hand-written Markdown page. It replaces each block's contents, formats the result with the page's own prettier config, then either writes the file or (in check mode) reports drift. Formatting before comparing ensures it agrees with the `prettier --check` that `complete` also runs over `docs/`.
- `scripts/docs/module-catalog.ts` — Builds the module catalogue: each module's place in the docs, derived from its `module.yaml` descriptor and the Markdown pages beside it. It feeds the module map, the "Every module" section of `docs/modules/start.md`, and the `/modules/` sidebar in `docs/.vitepress/config.mts`. Apart from `readCatalog` (the one disk read), everything is pure, so tests can drive it with a virtual module list.
- `scripts/docs/module-descriptor.ts` — Provides a single typed reader for a module's `module.yaml`. The docs generator that colours the module graph and the cross-cutting descriptor test both use it, so neither needs its own parse of the file. Each module's self-description lives here as one zod schema.
- `scripts/docs/module-map.ts` — Builds the "module map" block of `docs/modules/start.md`: every module placed on its floor, followed by a "reach" table. It is pure (entries and edges in, string out), so a test can compare the output with hand-written entries, and `generate-module-graph.ts` writes the result to the docs. The HTML is complete without JavaScript. `ModuleMap.vue` only adds click behavior.
- `scripts/docs/module-registry.ts` — Generates the text of `src/modules.ts`, the single module registry, from the folder names under `src/modules/` that contain a `module.ts`. Adding a module is adding a folder and removing one is deleting it. No hand-maintained list exists.
- `scripts/docs/repo-references.ts` — Shared machinery for deciding whether a path cited in a comment or doc still exists in the repo. It backs both `check-references.ts` (every `docs/*.md` page) and the `local/comment-links` ESLint rule (source comments), so the two checkers agree on what counts as a real path. Each caller keeps its own extra policy on top of these primitives. Markdown resolves `./relative` tokens through VitePress routing and bare `boilerplate-vue-frontend/...` tokens against the paired repo. `.ts` comments use the policy in `scripts/eslint/comment-links.ts`.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
