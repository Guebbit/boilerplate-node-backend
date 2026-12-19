---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: scripts/docs/
files: 19
updated: 2026-12-19T04:53:58.564362+00:00
---

# scripts/docs/

## Purpose

`scripts/docs/` keeps the docs and the code in agreement. Some scripts generate parts of the docs from the code: module graphs, role matrices, rate-limit budgets, the jobs table and the dependency map. Others check that what the docs claim is still true: cited paths, `docs/…` links, `npm run` names and front matter. It also generates the module registry (`src/modules.ts`) and the crontabs. Most generators accept `--check`, which reports drift instead of writing. That mode is what `complete` and `npm run check:contracts` run.

## Key parts

- **Marker-block infrastructure**
  - `marker-block.ts` is the shared write-or-report logic. It replaces the content between `<!-- name:start -->` and `<!-- name:end -->` markers and formats the result with the page's own prettier config. It then either writes the file or reports drift.
  - The doc generators below use it, so prose outside the markers is never touched.
- **Doc-table generators** (each rewrites a marked block in a docs page)
  - `generate-module-graph.ts` writes the module graph and grouped module list in `docs/modules/start.md`, plus a neighbourhood diagram on each module page. It uses `dependency-cruiser` and `onDomainEvent` subscriptions.
  - `generate-role-matrix.ts` writes the role matrix in `docs/understand/authorization.md` and a "who can do what" table on each module page.
  - `generate-rate-limit-budgets.ts` writes the budget table in `docs/understand/security.md`, reading module manifests and `INFRASTRUCTURE_RATE_LIMITS`.
  - `generate-audit-actions.ts` writes the audit action table in `docs/understand/events-and-logging.md`.
  - `generate-dependency-map.ts` writes `docs/reference/package-dependencies.md`. `dependency-groups.ts` holds the hand-kept package families it uses.
- **Jobs**
  - `generate-jobs.ts` writes `docker/crontab`, `k8s/base/crontab` and the jobs table in `docs/reference/ops.md` from declared jobs.
  - `jobs-render.ts` holds the pure rendering helpers it uses.
- **Module catalogue and registry**
  - `module-descriptor.ts` is the typed reader and validator for a module's descriptor file.
  - `module-catalog.ts` builds each module's tier, subdomain, summary and pages from those descriptors. It feeds `docs/modules/start.md` and the `/modules/` sidebar.
  - `module-registry.ts` builds the text of `src/modules.ts` from the `src/modules/*/module.ts` folders. `generate-module-registry.ts` is its CLI.
  - `generate-scenario-registries.ts` rebuilds the two scenario registries using logic in `scripts/scaffold/scenario-registry.ts`.
- **Reference checkers**
  - `check-references.ts` is the `npm run check` CLI. It verifies that paths in inline code spans on `docs/**/*.md` pages exist, and it enforces minimum-size floors so an empty sweep can't pass.
  - `document-facts.ts` holds pure checks that cited `npm run <x>` scripts exist and that pages have valid `type` and `audience` front matter.
  - `repo-references.ts` is the shared path-existence logic. It also backs the `local/comment-links` lint rule, so the docs and source comments agree on what counts as a real path.
  - `code-citations.ts` finds dead `docs/…` links and anchors cited outside `docs/`.
  - `audit-citations.ts` checks the repo paths cited in `scripts/audit/**` skills and registries.

## How it connects

- **`src/`, `src/app/`, `src/kernel/`:** The generators read these and the module folders. They derive the module registry, import graph, manifests and rate-limit data from them. The generated `src/modules.ts` lives in `src/`.
- **`src/infrastructure/` (adapters, config, http, observability):** The role matrix, rate-limit, audit-action and jobs generators read declarations from here. Examples are `INFRASTRUCTURE_RATE_LIMITS` and audit vocabulary. They turn those into doc tables, so the tables follow the code.
- **`scripts/scaffold/`:** `generate-scenario-registries.ts` calls its `scenario-registry.ts`, so scaffolding and regeneration use the same logic.
- **`scripts/contracts/` and `scripts/`:** `npm run check:contracts` runs `generate-jobs.ts --check`. `npm run regenerate` and `complete` run the generators in write or check mode.
- **`scenarios/`:** The scenario registries are rebuilt from the scenario file tree.
- **Repository root:** The scripts read and write `docs/`, `docker/crontab`, `k8s/base/crontab`, `package.json` and `.env-example`.

## Where to start

- `marker-block.ts` explains the shared pattern behind most generators: marked blocks, formatting before comparing, and `--check` drift reporting.
- `check-references.ts` is the main docs-verification entry point. `repo-references.ts` shows how a cited path is decided to be real.

## Connected modules
```mermaid
flowchart LR
    m_scripts_docs["scripts/docs/"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>40 files"]
    m_scripts_contracts["scripts/contracts/<br/>45 files"]
    m_scripts_scaffold["scripts/scaffold/<br/>10 files"]
    m_src["src/<br/>21 files"]
    m_src_app["src/app/<br/>16 files"]
    m_src_infrastructure["src/infrastructure/<br/>22 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_scripts_docs --- m_scenarios
    m_scripts_docs --- m_scripts
    m_scripts_docs --- m_scripts_contracts
    m_scripts_docs --- m_scripts_scaffold
    m_scripts_docs --- m_src
    m_scripts_docs --- m_src_app
    m_scripts_docs --- m_src_infrastructure
    m_scripts_docs --- m_src_infrastructure_adapters
    m_scripts_docs --- m_src_infrastructure_config
    m_scripts_docs --- m_src_infrastructure_http
    m_scripts_docs --- m_src_infrastructure_observability
    m_scripts_docs --- m_src_kernel
    style m_scripts_docs stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scenarios|scenarios/]] · [[target-repo_scripts|scripts/]] · [[target-repo_scripts_contracts|scripts/contracts/]] · [[target-repo_scripts_scaffold|scripts/scaffold/]] · [[target-repo_src|src/]] · [[target-repo_src_app|src/app/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_config|src/infrastructure/config/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_infrastructure_observability|src/infrastructure/observability/]] · [[target-repo_src_kernel|src/kernel/]]

## Files
- `scripts/docs/audit-citations.ts` — Audits the repo paths cited in `scripts/audit/**` skills (markdown) and registries (YAML), and reports citations that point at nothing on the current tier. It is the audit half of `check-references.ts`. Paths under a YAML `frontend:` key, or spelled `<frontend directory>/…`, are resolved against the paired frontend instead (and skipped if there is none).
- `scripts/docs/check-references.ts` — A CLI (`tsx`, run via `npm run check`) that sweeps the docs pages (`docs/**/*.md`) and verifies that every file path they claim in inline code spans actually exists. `docs:build` only fails on dead links. This script fails on dead factual claims. It also enforces minimum-size floors so a sweep that silently reads nothing can't report a clean tree.
- `scripts/docs/code-citations.ts` — Finds dead `docs/…` links cited *outside* `docs/` — in source, tests, scripts, configs, root docs, YAML and `.env-example`. It resolves citations the way `check-references.ts` resolves a page's own citations. It checks that the cited page is tracked and that any `#anchor` is a heading of that page. It does not judge wording, coverage or citation count.
- `scripts/docs/dependency-groups.ts` — This file holds the hand-maintained half of `docs/reference/package-dependencies.md`. It says which family each package belongs to and why. The generator derives everything else, meaning which packages exist and who imports each one. Typing those facts here too would let them drift.
- `scripts/docs/document-facts.ts` — Pure, text-in/findings-out checks for facts a docs page states about `package.json`. It verifies that every `npm run <x>` a page cites is a real script, and that every page opens with a valid front-matter `type` and `audience`. It does no I/O itself; `check-references.ts` supplies the pages and script names and reports the results.
- `scripts/docs/generate-audit-actions.ts` — A `tsx` script that generates the audit action reference table in `docs/understand/events-and-logging.md`. It rewrites only the block between `<!-- audit-actions:start -->` and `<!-- audit-actions:end -->` and leaves the surrounding prose alone. Because the table is committed and reviewed, a renamed or added action shows up as a diff, so the page acts as the regression guard for the audit vocabulary. With `--check` it reports drift instead of writing, and `complete` runs it in that mode.
- `scripts/docs/generate-dependency-map.ts` — A `tsx` script that generates the two tables in `docs/reference/package-dependencies.md`: every `package.json` dependency grouped by purpose, plus, for packages no hand-kept group claims, the single module that imports it. It rewrites only the marker-delimited blocks in the page and leaves the surrounding prose alone. With `--check` it reports drift instead of writing, which is what the `complete` run uses.
- `scripts/docs/generate-jobs.ts` — A CLI script (run as a step of `npm run regenerate`) that derives everything that depends on declared jobs from a single source: the `docker/crontab`, its Kubernetes copy `k8s/base/crontab`, and the jobs table in `docs/reference/ops.md`. Jobs are declared once and written to three places, so a hand-maintained schedule can't be missed and silently never run. With `--check` it reports drift instead of writing, which is what `npm run check:contracts` uses.
- `scripts/docs/generate-module-graph.ts` — A `tsx` script that generates the module dependency graph and the grouped module list in `docs/modules/start.md`. It also generates one neighbourhood diagram per module page. The output comes from the real import graph (via `dependency-cruiser`, the same tool behind `npm run check:architecture`) and from `onDomainEvent` subscriptions, so the diagrams can't drift from the code. With `--check` it only verifies that the generated blocks are current instead of rewriting them. The header says this check runs in `complete`.
- `scripts/docs/generate-module-registry.ts` — CLI entry script (run via `tsx`, wired to `npm run regenerate`) that generates a `modules.generated.ts` file from the module folders on disk. With `--check`, it reports drift between the generated file and what is on disk instead of writing.
- `scripts/docs/generate-rate-limit-budgets.ts` — A `tsx` script that generates the rate-limit budget table in `docs/understand/security.md`. It reads `RateLimitBudget` data from every enabled module's manifest, plus `INFRASTRUCTURE_RATE_LIMITS`, and rewrites the block between marker comments. It exists so the doc can't silently go stale when a budget's default, window or env var changes in code. Prose outside the markers is left untouched.
- `scripts/docs/generate-role-matrix.ts` — A `tsx` script that generates the effective role matrix in `docs/understand/authorization.md`, showing which rules each role actually holds per module. It also generates a "who can do what" table on each module's docs page. Generated blocks sit between marker comments and the surrounding prose is left alone. `--check` reports drift instead of rewriting, and `complete` runs it. The tables exist because they can't be reliably derived by hand: `admin` holds many named tenant sets, and every signed-in caller is a customer first.
- `scripts/docs/generate-scenario-registries.ts` — A small `tsx` CLI script behind `npm run regenerate`. It rebuilds the two scenario registries from the file tree, using the logic in `scripts/scaffold/scenario-registry.ts`. With `--check` it only reports drift instead of writing; this is the mode that `complete` runs.
- `scripts/docs/jobs-render.ts` — Pure text-rendering helpers that turn job declarations (`JobDeclaration`) into two artifacts: the `docker/crontab` contents and the jobs table for the ops page. It does no I/O, so tests can compare output against declarations without touching disk. `generate-jobs.ts` is the one that writes the results.
- `scripts/docs/marker-block.ts` — Shared write-or-report logic for doc generators that keep a generated block between `<!-- name:start -->` / `<!-- name:end -->` markers inside an otherwise hand-written Markdown page. It replaces each block's contents, formats the result with the page's own prettier config, then either writes the file or (in check mode) reports drift. Formatting before comparing ensures it agrees with the `prettier --check` that `complete` also runs over `docs/`.
- `scripts/docs/module-catalog.ts` — Builds the module catalogue used by the docs: each module's tier, subdomain, summary and deeper pages, all derived from each module's own descriptor (its `tier:` tag and summary, read through `module-descriptor.ts`) and the Markdown files beside the docs. It feeds both the "Every module" section of `docs/modules/start.md` and the `/modules/` VitePress sidebar. This way a new module appears in the right place by declaring a `tier:` and a summary, with no hand-kept list of names. Everything is pure except `readCatalog`, which does the only disk read, so tests can drive the rest with a virtual module list.
- `scripts/docs/module-descriptor.ts` — Provides one typed reader and validator for a module's descriptor file (named `module.yaml` in the code). It's shared by the docs generator that colours the module graph and the cross-cutting test that checks every descriptor. This avoids a second hand-rolled parse that would drift when one side adds a field.
- `scripts/docs/module-registry.ts` — Generates the text of `src/modules.ts`, the single module registry, from the folder names under `src/modules/` that contain a `module.ts`. Adding a module is adding a folder and removing one is deleting it. No hand-maintained list exists.
- `scripts/docs/repo-references.ts` — Shared machinery for deciding whether a path cited in a comment still exists in the repo. It backs both `check-references.ts` (every `docs/*.md` page) and the `.ts`/`.tsx` half of `local/comment-links` (every source comment), so the two checkers agree on what counts as a real path. Policies that differ between them stay in those callers: markdown resolves `./relative` tokens through VitePress routing and bare `boilerplate-vue-frontend/...` tokens against the paired repo.

---
[[target-repo_INDEX|← target-repo index]]
