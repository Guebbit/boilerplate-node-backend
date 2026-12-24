---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: scripts/docs/
files: 19
updated: 2026-12-24T23:47:31.138982+00:00
---

# scripts/docs/

## Purpose

`scripts/docs/` keeps the documentation and a few generated source files in step with the code. It has two kinds of tool. Generators rewrite marker-delimited blocks in docs pages, or whole generated files, from the real source of truth. Checkers fail when a page claims something the repo no longer supports, such as a dead path, a missing `npm run` script or a broken `docs/…` link. Most generators take `--check`, which reports drift instead of writing. That mode is what `complete` and `npm run check:contracts` run.

## Key parts

- **Generated doc blocks**
  - `generate-audit-actions.ts` writes the audit action table in `docs/understand/events-and-logging.md`.
  - `generate-dependency-map.ts` writes the tables in `docs/reference/package-dependencies.md`. `dependency-groups.ts` holds the hand-kept package families it uses.
  - `generate-rate-limit-budgets.ts` writes the budget table in `docs/understand/security.md`.
  - `generate-role-matrix.ts` writes the role matrix in `docs/understand/authorization.md` and the "who can do what" table on module pages. It asks the evaluator (`heldRules`) what a role may do.
  - `generate-module-graph.ts` writes the module graph and grouped module list in `docs/modules/start.md`, plus a neighbourhood diagram per module page. It draws them from the `dependency-cruiser` import graph and `onDomainEvent` subscriptions.
- **Shared block writer**
  - `marker-block.ts` replaces the content between `<!-- name:start -->` and `<!-- name:end -->` markers. It formats with the page's prettier config, then writes the file or reports drift, so it agrees with `prettier --check`.
- **Jobs**
  - `generate-jobs.ts` writes `docker/crontab`, `k8s/base/crontab` and the jobs table in `docs/reference/ops.md` from one set of job declarations.
  - `jobs-render.ts` holds the pure rendering helpers it uses.
- **Module registry and catalogue**
  - `generate-module-registry.ts` and `module-registry.ts` produce `src/modules.ts` from the module folders that contain a `module.ts`.
  - `generate-scenario-registries.ts` rebuilds the two scenario registries using `scripts/scaffold/scenario-registry.ts`.
  - `module-descriptor.ts` is the typed reader for `module.yaml`.
  - `module-catalog.ts` builds each module's tier, summary and pages from those descriptors. It feeds `docs/modules/start.md` and the `/modules/` sidebar.
- **Reference checkers**
  - `check-references.ts` is the CLI behind `npm run check`. It verifies that file paths in `docs/**/*.md` code spans exist, and it enforces minimum-size floors so an empty sweep can't pass.
  - `document-facts.ts` has pure checks for `npm run <x>` citations and front-matter `type` and `audience`.
  - `audit-citations.ts` checks paths cited in `scripts/audit/**` skills and registries.
  - `code-citations.ts` checks `docs/…` links cited outside `docs/`, including `#anchor` headings.
  - `repo-references.ts` is the shared path-existence logic. The `comment-links` lint rule uses it too.

## How it connects

- **`docs/`**: this is the main target. Generators write into pages such as `docs/modules/start.md`, `docs/reference/` and `docs/understand/`. Checkers read the pages and verify them.
- **`src/` and its submodules (`src/app/`, `src/kernel/`, `src/infrastructure/` with `adapters`, `config`, `http` and `observability`)**: the generators read real code for the audit vocabulary, rate-limit budgets, role evaluation, module manifests and descriptors. The module registry generator writes `src/modules.ts`.
- **`scenarios/` and `scripts/scaffold/`**: `generate-scenario-registries.ts` derives the scenario registries from the file tree, using logic in `scripts/scaffold/scenario-registry.ts`.
- **`scripts/contracts/`**: `generate-jobs.ts --check` is the drift check that `npm run check:contracts` uses.
- **Repository root and `scripts/`**: the scripts read `package.json`, `docker/crontab`, `k8s/base/crontab` and `module.yaml` files. They run through `npm run` entries (`check`, `regenerate`, `complete`).

## Where to start

- `marker-block.ts`: the write-or-check pattern every doc generator shares.
- `check-references.ts`: the main checker. It shows how the `repo-references.ts` and `document-facts.ts` helpers fit together.

## Connected modules
```mermaid
flowchart LR
    m_scripts_docs["scripts/docs/"]
    m_docs["docs/<br/>11 files"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>50 files"]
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
    m_scripts_docs --- m_docs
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

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_docs|docs/]] · [[boilerplate-node-backend_scenarios|scenarios/]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_scaffold|scripts/scaffold/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]]

## Files
- `scripts/docs/audit-citations.ts` — Checks that repo paths cited in a tier's audit skills (markdown) and registries (YAML) under `scripts/audit/**` actually exist. It is the audit half of `check-references.ts`. It resolves each cited path against this tier's tree, or against the paired frontend's tree when the citation targets the frontend. It returns the number of claims read and the dead ones.
- `scripts/docs/check-references.ts` — A CLI (`tsx`, run via `npm run check`) that sweeps the docs pages (`docs/**/*.md`) and verifies that every file path they claim in inline code spans actually exists. `docs:build` only fails on dead links. This script fails on dead factual claims. It also enforces minimum-size floors so a sweep that silently reads nothing can't report a clean tree.
- `scripts/docs/code-citations.ts` — Finds dead `docs/…` links cited *outside* `docs/` — in source, tests, scripts, configs, root docs, YAML and `.env-example`. It resolves citations the way `check-references.ts` resolves a page's own citations. It checks that the cited page is tracked and that any `#anchor` is a heading of that page. It does not judge wording, coverage or citation count.
- `scripts/docs/dependency-groups.ts` — Holds the hand-maintained half of `docs/reference/package-dependencies.md`: which family each package belongs to, and why. The rest of that page (which packages exist and which modules import them) is derived by `generate-dependency-map.ts`. Keeping it out of this file means it can't drift.
- `scripts/docs/document-facts.ts` — Pure, text-in/findings-out checks for facts a docs page states about `package.json`. It verifies that every `npm run <x>` a page cites is a real script, and that every page opens with a valid front-matter `type` and `audience`. It does no I/O itself; `check-references.ts` supplies the pages and script names and reports the results.
- `scripts/docs/generate-audit-actions.ts` — A `tsx` script that generates the audit action reference table in `docs/understand/events-and-logging.md`. It rewrites only the block between `<!-- audit-actions:start -->` and `<!-- audit-actions:end -->` and leaves the surrounding prose alone. Because the table is committed and reviewed, a renamed or added action shows up as a diff, so the page acts as the regression guard for the audit vocabulary. With `--check` it reports drift instead of writing, and `complete` runs it in that mode.
- `scripts/docs/generate-dependency-map.ts` — A `tsx` script that generates the two tables in `docs/reference/package-dependencies.md`: every `package.json` dependency grouped by purpose, plus, for packages no hand-kept group claims, the single module that imports it. It rewrites only the marker-delimited blocks in the page and leaves the surrounding prose alone. With `--check` it reports drift instead of writing, which is what the `complete` run uses.
- `scripts/docs/generate-jobs.ts` — A CLI script (run as a step of `npm run regenerate`) that derives everything that depends on declared jobs from a single source: the `docker/crontab`, its Kubernetes copy `k8s/base/crontab`, and the jobs table in `docs/reference/ops.md`. Jobs are declared once and written to three places, so a hand-maintained schedule can't be missed and silently never run. With `--check` it reports drift instead of writing, which is what `npm run check:contracts` uses.
- `scripts/docs/generate-module-graph.ts` — A `tsx` script that generates the module dependency graph and the grouped module list in `docs/modules/start.md`. It also generates one neighbourhood diagram per module page. The output comes from the real import graph (via `dependency-cruiser`, the same tool behind `npm run check:architecture`) and from `onDomainEvent` subscriptions, so the diagrams can't drift from the code. With `--check` it only verifies that the generated blocks are current instead of rewriting them. The header says this check runs in `complete`.
- `scripts/docs/generate-module-registry.ts` — A small `tsx` CLI entry point behind `npm run regenerate`. It produces the generated module registry file, `modules.generated.ts`, from the module folders on disk. With `--check`, it reports drift instead of writing.
- `scripts/docs/generate-rate-limit-budgets.ts` — A `tsx` script that generates the rate-limit budget table in `docs/understand/security.md`. It reads `RateLimitBudget` data from every enabled module's manifest, plus `INFRASTRUCTURE_RATE_LIMITS`, and rewrites the block between marker comments. It exists so the doc can't silently go stale when a budget's default, window or env var changes in code. Prose outside the markers is left untouched.
- `scripts/docs/generate-role-matrix.ts` — A `tsx` script that generates the effective role matrix in `docs/understand/authorization.md`. It also generates the "who can do what" table on each module's docs page. Both are written between marker comments, and the prose around them is left untouched. It answers "what may this role actually do" by asking the evaluator (`heldRules`) rather than re-expanding permission sets. Those answers can't be reliably worked out by hand. `admin` holds most tenant sets by name, and every signed-in caller is also a `customer`. With `--check` it reports drift instead of rewriting, and `complete` runs it that way.
- `scripts/docs/generate-scenario-registries.ts` — A small `tsx` CLI script behind `npm run regenerate`. It rebuilds the two scenario registries from the file tree, using the logic in `scripts/scaffold/scenario-registry.ts`. With `--check` it only reports drift instead of writing; this is the mode that `complete` runs.
- `scripts/docs/jobs-render.ts` — Pure text-rendering helpers that turn job declarations (`JobDeclaration`) into two artifacts: the `docker/crontab` contents and the jobs table for the ops page. It does no I/O, so tests can compare output against declarations without touching disk. `generate-jobs.ts` is the one that writes the results.
- `scripts/docs/marker-block.ts` — Shared write-or-report logic for doc generators that keep a generated block between `<!-- name:start -->` / `<!-- name:end -->` markers inside an otherwise hand-written Markdown page. It replaces each block's contents, formats the result with the page's own prettier config, then either writes the file or (in check mode) reports drift. Formatting before comparing ensures it agrees with the `prettier --check` that `complete` also runs over `docs/`.
- `scripts/docs/module-catalog.ts` — Builds the module catalogue used by the docs: each module's tier, subdomain, summary and deeper pages, all derived from each module's own descriptor (its `tier:` tag and summary, read through `module-descriptor.ts`) and the Markdown files beside the docs. It feeds both the "Every module" section of `docs/modules/start.md` and the `/modules/` VitePress sidebar. This way a new module appears in the right place by declaring a `tier:` and a summary, with no hand-kept list of names. Everything is pure except `readCatalog`, which does the only disk read, so tests can drive the rest with a virtual module list.
- `scripts/docs/module-descriptor.ts` — Provides one typed reader for a module's `module.yaml`. The docs generator that colours the module graph and the cross-cutting descriptor test both use it. This keeps them from drifting apart through separate hand-rolled parses of the same file.
- `scripts/docs/module-registry.ts` — Generates the text of `src/modules.ts`, the single module registry, from the folder names under `src/modules/` that contain a `module.ts`. Adding a module is adding a folder and removing one is deleting it. No hand-maintained list exists.
- `scripts/docs/repo-references.ts` — Shared machinery for deciding whether a path cited in a comment or doc still exists in the repo. It backs both `check-references.ts` (every `docs/*.md` page) and the `.ts`/`.tsx` half of the `comment-links` lint rule, so the two checkers agree on what counts as a real path. Each caller keeps its own policy on top of these primitives. Markdown handles `./relative` tokens (VitePress routing) and bare paired-repo tokens, and the lint rule handles its own cases.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
