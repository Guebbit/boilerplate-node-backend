---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: scripts/docs/
files: 19
updated: 2026-12-14T09:37:59.448079+00:00
---

# scripts/docs/

## Purpose

`scripts/docs/` keeps the documentation honest. It holds two kinds of tooling: checkers that fail when docs, source comments or skills cite paths, `docs/…` links, `npm run` scripts or front-matter that don't exist, and generators that write derived facts (module graph, role matrix, rate-limit budgets, jobs, dependency map, audit actions, registries) into docs and config. Each generator rewrites only marker-delimited blocks and has a `--check` mode that reports drift instead of writing. `npm run check` and `complete` use that mode, so the published docs can't drift from the code.

## Key parts

- **Reference checkers**
  - `check-references.ts` is the `npm run check` CLI. It verifies that file paths in inline code spans on `docs/**/*.md` pages exist, and it enforces minimum-size floors so an empty sweep can't pass.
  - `audit-citations.ts` does the same for paths cited in `scripts/audit/**` skills and YAML registries.
  - `code-citations.ts` finds dead `docs/…` links, and bad `#anchor`s, cited outside `docs/`.
  - `document-facts.ts` holds pure checks that every `npm run <x>` is a real script and every page has a valid front-matter `type` and `audience`.
  - `repo-references.ts` holds the shared path-existence logic. It is also used by the `local/comment-links` ESLint rule, so comments and docs agree on what counts as a real path.
- **Generators (`generate-*.ts`)**
  - `generate-module-graph.ts` builds the module dependency graph in `docs/modules/start.md` and a neighbourhood diagram on each module page, from the real `dependency-cruiser` import graph and event subscriptions in source.
  - `generate-role-matrix.ts` writes the effective role matrix in `docs/understand/authorization.md` and a per-module "who can do what" table.
  - `generate-rate-limit-budgets.ts` writes the budget table in `docs/understand/security.md`.
  - `generate-audit-actions.ts` writes the audit action table in `docs/understand/events-and-logging.md`.
  - `generate-dependency-map.ts` writes the tables in `docs/reference/package-dependencies.md`. The hand-kept grouping and rationale live in `dependency-groups.ts`.
  - `generate-jobs.ts` writes `docker/crontab`, `k8s/base/crontab` and the ops jobs table. `jobs-render.ts` supplies the pure text rendering.
  - `generate-module-registry.ts` writes the generated module registry. `module-registry.ts` builds the text of `src/modules.ts` from the folders under `src/modules/` that contain a `module.ts`.
  - `generate-scenario-registries.ts` rebuilds the two scenario registries, using `scripts/scaffold/scenario-registry.ts`.
- **Shared plumbing**
  - `marker-block.ts` implements the write-or-report logic for `<!-- name:start -->` / `<!-- name:end -->` blocks. It formats with the page's prettier config before comparing, so it agrees with `prettier --check`.
  - `module-descriptor.ts` is the typed reader for each module's `module.yaml`.
  - `module-catalog.ts` builds the module catalogue (tier, subdomain, summary, deeper pages) that feeds `docs/modules/start.md` and the `/modules/` sidebar.

## How it connects

- The generators read from `src/` (module folders, manifests, `src/modules.ts`), and the rate-limit generator also reads `INFRASTRUCTURE_RATE_LIMITS`. The graph shows dependencies on `src/app/`, `src/kernel/`, and `src/infrastructure/` (adapters, config, http, observability). I can't tell from the descriptions exactly which file in each of those the scripts read.
- `generate-scenario-registries.ts` depends on `scripts/scaffold/` (`scenario-registry.ts`) and rebuilds registries from the `scenarios/` file tree.
- `audit-citations.ts` checks citations in `scripts/audit/**`.
- `scripts/eslint/comment-links.ts` reuses `repo-references.ts`.
- Output lands in `docs/`, `docker/` and `k8s/` at the repo root, and `src/modules.ts` is the generated registry. The checks run through `npm run check`, `npm run regenerate` and `complete`.
- Dependency-graph links to `scripts/` and `scripts/contracts/` exist, but the descriptions don't say what they are used for.

## Where to start

- `marker-block.ts`: the shared write-or-check mechanism that every doc generator follows.
- `check-references.ts`: the main entry point for the checkers. It shows how the pure helpers (`document-facts.ts`, `repo-references.ts`) are combined.

## Connected modules
```mermaid
flowchart LR
    m_scripts_docs["scripts/docs/"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>35 files"]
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
- `scripts/docs/dependency-groups.ts` — Holds the hand-maintained half of `docs/reference/package-dependencies.md`: which family each npm package belongs to, why it's there, and where to read more. The rest of that page (which packages exist, who imports them) is derived by `generate-dependency-map.ts`, so only the grouping and rationale live here to avoid drift.
- `scripts/docs/document-facts.ts` — Pure, text-in/findings-out checks for facts a docs page states about `package.json`. It verifies that every `npm run <x>` a page cites is a real script, and that every page opens with a valid front-matter `type` and `audience`. It does no I/O itself; `check-references.ts` supplies the pages and script names and reports the results.
- `scripts/docs/generate-audit-actions.ts` — A `tsx` script that generates the audit action reference table in `docs/understand/events-and-logging.md`. It rewrites only the block between `<!-- audit-actions:start -->` and `<!-- audit-actions:end -->` and leaves the surrounding prose alone. Because the table is committed and reviewed, a renamed or added action shows up as a diff, so the page acts as the regression guard for the audit vocabulary. With `--check` it reports drift instead of writing, and `complete` runs it in that mode.
- `scripts/docs/generate-dependency-map.ts` — A `tsx` script that generates the two tables in `docs/reference/package-dependencies.md`: every `package.json` dependency grouped by purpose, plus, for packages no hand-kept group claims, the single module that imports it. It rewrites only the marker-delimited blocks in the page and leaves the surrounding prose alone. With `--check` it reports drift instead of writing, which is what the `complete` run uses.
- `scripts/docs/generate-jobs.ts` — A `tsx` script, run as a step of `npm run regenerate`, that derives everything dependent on declared jobs: the `docker/crontab`, its Kubernetes copy `k8s/base/crontab`, and the jobs table in the ops reference page. Jobs are declared once and written to all three places, so a hand-kept schedule can't be missed. With `--check` it reports drift instead of writing, which is what `npm run check` runs.
- `scripts/docs/generate-module-graph.ts` — A `tsx` script that generates the module dependency graph and grouped module list in `docs/modules/start.md`, plus a per-module neighbourhood diagram on each module page. It reads the real import graph from `dependency-cruiser`, and reads event subscriptions from source, so the published diagrams can't drift from the code. With `--check` it only verifies that the generated blocks are current (the header says this runs in `complete`).
- `scripts/docs/generate-module-registry.ts` — Executable script (`#!/usr/bin/env tsx`) behind `npm run regenerate`. It writes a generated module registry file (named `modules.generated.ts`, per the header comment), derived from the module folders on disk. With `--check`, it reports drift instead of writing.
- `scripts/docs/generate-rate-limit-budgets.ts` — A `tsx` script that generates the rate-limit budget table in `docs/understand/security.md`. It reads `RateLimitBudget` data from every enabled module's manifest, plus `INFRASTRUCTURE_RATE_LIMITS`, and rewrites the block between marker comments. It exists so the doc can't silently go stale when a budget's default, window or env var changes in code. Prose outside the markers is left untouched.
- `scripts/docs/generate-role-matrix.ts` — A `tsx` script that generates the effective role matrix in `docs/understand/authorization.md`, showing which rules each role actually holds per module. It also generates a "who can do what" table on each module's docs page. Generated blocks sit between marker comments and the surrounding prose is left alone. `--check` reports drift instead of rewriting, and `complete` runs it. The tables exist because they can't be reliably derived by hand: `admin` holds many named tenant sets, and every signed-in caller is a customer first.
- `scripts/docs/generate-scenario-registries.ts` — A small `tsx` CLI script behind `npm run regenerate`. It rebuilds the two scenario registries from the file tree, using the logic in `scripts/scaffold/scenario-registry.ts`. With `--check` it only reports drift instead of writing; this is the mode that `complete` runs.
- `scripts/docs/jobs-render.ts` — Pure text-rendering helpers that turn job declarations (`JobDeclaration`) into two artifacts: the `docker/crontab` contents and the jobs table for the ops page. It does no I/O, so tests can compare output against declarations without touching disk. `generate-jobs.ts` is the one that writes the results.
- `scripts/docs/marker-block.ts` — Shared write-or-report logic for doc generators that keep a generated block between `<!-- name:start -->` / `<!-- name:end -->` markers inside an otherwise hand-written Markdown page. It replaces each block's contents, formats the result with the page's own prettier config, then either writes the file or (in check mode) reports drift. Formatting before comparing ensures it agrees with the `prettier --check` that `complete` also runs over `docs/`.
- `scripts/docs/module-catalog.ts` — Builds the module catalogue used by the docs: each module's tier, subdomain, summary and deeper pages, all derived from each module's own descriptor (its `tier:` tag and summary, read through `module-descriptor.ts`) and the Markdown files beside the docs. It feeds both the "Every module" section of `docs/modules/start.md` and the `/modules/` VitePress sidebar. This way a new module appears in the right place by declaring a `tier:` and a summary, with no hand-kept list of names. Everything is pure except `readCatalog`, which does the only disk read, so tests can drive the rest with a virtual module list.
- `scripts/docs/module-descriptor.ts` — Provides a single typed reader for a module's descriptor file (the `module.yaml` inside each module folder). The docs generator that colours the module graph and the cross-cutting descriptor test both use it, so neither needs its own hand-rolled parse that could drift when a field is added. It defines the descriptor schema, the tier helpers and the disk-reading functions.
- `scripts/docs/module-registry.ts` — Generates the text of `src/modules.ts`, the single module registry, from the folder names under `src/modules/` that contain a `module.ts`. Adding a module is adding a folder and removing one is deleting it. No hand-maintained list exists.
- `scripts/docs/repo-references.ts` — Shared machinery for deciding whether a path cited in a comment still exists in the repo. It backs both `check-references.ts` (every `docs/*.md` page) and the `.ts`/`.tsx` half of `local/comment-links` (every source comment), so the two checkers agree on what counts as a real path. Each caller keeps its own policy on top of these primitives: markdown resolution of `./relative` tokens (VitePress routing) and bare `boilerplate-vue-frontend/...` tokens (paired repo) stays in `check-references.ts`, and the `.ts`-comment policy stays in `scripts/eslint/comment-links.ts`.

---
[[target-repo_INDEX|← target-repo index]]
