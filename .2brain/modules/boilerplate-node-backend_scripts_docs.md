---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: scripts/docs/
files: 20
updated: 2026-12-29T06:47:52.622846+00:00
---

# scripts/docs/

## Purpose

`scripts/docs/` keeps the repo's documentation consistent with the code. It has two kinds of tooling. Generators rewrite marker-delimited blocks inside hand-written docs pages (and a few generated source and config files) from the real source of truth. Checkers fail when a page cites a file, link, script or front-matter value that no longer exists. Most generators also take `--check`, which reports drift instead of writing. That mode is what `complete` and `npm run check:contracts` run.

## Key parts

- **Shared plumbing**
  - `marker-block.ts` is the common write-or-report logic for `<!-- name:start -->` / `<!-- name:end -->` blocks. It handles marker replacement, prettier formatting and drift checking.
  - `repo-references.ts` decides whether a cited path still exists. It is shared with the `local/comment-links` ESLint rule.
- **Reference checkers**
  - `check-references.ts` is the `npm run check` CLI. It verifies the paths cited in `docs/**/*.md` code spans and enforces minimum-size floors so an empty sweep can't pass.
  - `document-facts.ts` holds pure checks for `npm run <x>` citations and for front-matter `type` and `audience`.
  - `code-citations.ts` finds dead `docs/…` links cited from outside `docs/`, including anchors.
  - `audit-citations.ts` checks the paths cited by the `scripts/audit/**` skills and registries.
- **Docs-block generators**
  - `generate-audit-actions.ts` writes the audit action table in `events-and-logging.md`.
  - `generate-rate-limit-budgets.ts` writes the budget table in `security.md`.
  - `generate-role-matrix.ts` writes the role matrix in `authorization.md` and a "who can do what" table on each module page.
  - `generate-dependency-map.ts` writes the dependency tables in `package-dependencies.md`. It reads the hand-kept groups in `dependency-groups.ts`.
  - `generate-jobs.ts` writes `docker/crontab`, `k8s/base/crontab` and the ops jobs table. It uses the pure renderers in `jobs-render.ts`.
- **Module catalogue and graph**
  - `module-descriptor.ts` is the single typed reader of `module.yaml`.
  - `module-catalog.ts` builds the catalogue. `readCatalog` is the only disk read.
  - `module-map.ts` is the pure renderer for the module map and reach table.
  - `generate-module-graph.ts` writes `docs/modules/start.md` and the per-module neighbourhood diagrams. It uses the `dependency-cruiser` import graph and `onDomainEvent` subscriptions.
- **Code registries**
  - `module-registry.ts` produces the text of `src/modules.ts` from the folders under `src/modules/` that contain a `module.ts`.
  - `generate-module-registry.ts` is the entry point that writes or checks it. The entry point's own description names the output `modules.generated.ts`.
  - `generate-scenario-registries.ts` rebuilds the two scenario registries from the file tree. It uses `scripts/scaffold/scenario-registry.ts`.

## How it connects

- The generators read from the code areas the generated docs describe. Examples are the module manifests and rate-limit data (`src/modules/...`, `src/infrastructure/...`), the role definitions and the audit vocabulary. Where they pull from shared kernel and infrastructure code, that is why those modules appear as dependencies. I can't tell from the evidence which generator imports which area.
- Several generators run under `npm run regenerate`. The `--check` variants run in `complete`, and `npm run check:contracts` runs the `generate-jobs.ts` check. Those entry points live at the repository root and in `scripts/`.
- The checkers share `repo-references.ts` with the ESLint rule in `scripts/eslint/comment-links.ts`. Module descriptors and their paired Markdown pages feed the catalogue.
- `scripts/scaffold/scenario-registry.ts` supplies the scenario-registry logic. The audit checker reads `scripts/audit/**`.

## Where to start

- `marker-block.ts`: every generator follows the marker, write and `--check` pattern it defines.
- `check-references.ts`: the main checker CLI, which shows how pages are swept and how `repo-references.ts` and `document-facts.ts` are used.

## Connected modules
```mermaid
flowchart LR
    m_scripts_docs["scripts/docs/"]
    m_scripts["scripts/<br/>77 files"]
    m_scripts_contracts["scripts/contracts/<br/>49 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_account_controllers["src/modules/account/controllers/<br/>44 files"]
    m_src_modules_observability["src/modules/observability/<br/>29 files"]
    m_src_modules_webhooks["src/modules/webhooks/<br/>40 files"]
    m_scripts_docs --- m_scripts
    m_scripts_docs --- m_scripts_contracts
    m_scripts_docs --- m_src_app
    m_scripts_docs --- m_src_infrastructure
    m_scripts_docs --- m_src_infrastructure_adapters
    m_scripts_docs --- m_src_infrastructure_config
    m_scripts_docs --- m_src_infrastructure_http
    m_scripts_docs --- m_src_infrastructure_observability
    m_scripts_docs --- m_src_kernel
    m_scripts_docs --- m_src_modules_account_controllers
    m_scripts_docs --- m_src_modules_observability
    m_scripts_docs --- m_src_modules_webhooks
    style m_scripts_docs stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_account_controllers|src/modules/account/controllers/]] · [[boilerplate-node-backend_src_modules_observability|src/modules/observability/]] · [[boilerplate-node-backend_src_modules_webhooks|src/modules/webhooks/]]

## Files
- `scripts/docs/audit-citations.ts` — Checks that repo paths cited by the audit skills (markdown) and registries (YAML) under `scripts/audit/**` actually exist on the current tier. It is the audit half of `check-references.ts`. It counts every path claim it finds and returns the ones that point at nothing, so a sweep can fail on dead citations.
- `scripts/docs/check-references.ts` — A CLI (`tsx`, run via `npm run check`) that sweeps the docs pages (`docs/**/*.md`) and verifies every file path they claim in inline code spans actually exists in the repo. `docs:build` only rejects dead links; this rejects dead facts. It enforces minimum-size floors so a sweep that silently reads nothing cannot report a clean tree.
- `scripts/docs/code-citations.ts` — Finds dead `docs/…` links cited from files *outside* `docs/` (source, tests, scripts, configs, root docs, YAML, `.env-example`). It resolves citations the way `check-references.ts` does for a page's own links: the cited page must be a tracked file, and any `#anchor` must match a heading in that page. It does not judge wording, coverage or citation counts.
- `scripts/docs/dependency-groups.ts` — Holds the hand-maintained half of `docs/reference/package-dependencies.md`. It records which family each npm package belongs to, why it's used, and where to read more. The rest of that page (which packages exist and which modules import them) is derived by `generate-dependency-map.ts`, so it is deliberately not repeated here. It is a plain data module with one helper and no side effects.
- `scripts/docs/document-facts.ts` — Pure, text-in/findings-out checks for facts a docs page states about `package.json`. It verifies that every `npm run <x>` a page cites is a real script, and that every page opens with a valid front-matter `type` and `audience`. It does no I/O itself; `check-references.ts` supplies the pages and script names and reports the results.
- `scripts/docs/generate-audit-actions.ts` — A `tsx` script that generates the audit action reference table in `docs/understand/events-and-logging.md`. It rewrites only the block between `<!-- audit-actions:start -->` and `<!-- audit-actions:end -->` and leaves the surrounding prose alone. Because the table is committed and reviewed, a renamed or added action shows up as a diff, so the page works as the regression guard for the audit vocabulary. With `--check` it reports drift instead of writing, and `complete` runs it that way.
- `scripts/docs/generate-dependency-map.ts` — A `tsx` script that generates the two tables in `docs/reference/package-dependencies.md`: every `package.json` dependency grouped by purpose, and, for packages no hand-kept group claims, the single module that imports them. It rewrites marker-delimited blocks in the page and leaves the surrounding prose untouched. With `--check` it reports drift instead of writing, which is what `complete` runs. Ownership is derived by scanning the code, so it isn't a hand-kept copy that can go stale.
- `scripts/docs/generate-jobs.ts` — A CLI script (run as a step of `npm run regenerate`) that derives everything that depends on declared jobs from a single source: the `docker/crontab`, its Kubernetes copy `k8s/base/crontab`, and the jobs table in `docs/reference/ops.md`. Jobs are declared once and written to three places, so a hand-maintained schedule can't be missed and silently never run. With `--check` it reports drift instead of writing, which is what `npm run check:contracts` uses.
- `scripts/docs/generate-module-graph.ts` — A `tsx` script that generates the module map and grouped module list in `docs/modules/start.md`, plus one neighbourhood diagram per module page. The diagrams come from the real import graph (`dependency-cruiser`) and from `onDomainEvent` subscriptions in source. This keeps the published graph from drifting after imports change. With `--check` it only verifies that the blocks are current and fails if they diverge. The header says this runs in `complete`.
- `scripts/docs/generate-module-registry.ts` — A small `tsx` CLI entry point behind `npm run regenerate`. It writes a generated module registry file, `modules.generated.ts`, built from the module folders on disk. With `--check`, it reports drift instead of writing, so it can verify the generated file is up to date.
- `scripts/docs/generate-rate-limit-budgets.ts` — A `tsx` script that generates the rate-limit budget table in `docs/understand/security.md`. It reads `RateLimitBudget` data from every enabled module's manifest, plus `INFRASTRUCTURE_RATE_LIMITS`, and rewrites the block between marker comments. Surrounding prose is left untouched. It exists so the doc cannot silently drift when a budget's default, window or env var changes in code.
- `scripts/docs/generate-role-matrix.ts` — A `tsx` script that generates the effective role matrix in `docs/understand/authorization.md`. It also generates a "who can do what" table on each module's docs page. It rewrites only the content between marker comments and leaves the surrounding prose alone. With `--check` it reports drift without writing, and `complete` runs it in that mode. The tables exist because the answer can't reliably be worked out by hand. `admin` holds most tenant sets by name, and every signed-in caller is a customer first.
- `scripts/docs/generate-scenario-registries.ts` — A small `tsx` CLI script behind `npm run regenerate`. It rebuilds the two scenario registries from the file tree, using the logic in `scripts/scaffold/scenario-registry.ts`. With `--check` it only reports drift instead of writing; this is the mode that `complete` runs.
- `scripts/docs/jobs-render.ts` — Pure text renderers that turn job declarations (`JobDeclaration`) into two artifacts: the `docker/crontab` file and the jobs table on the ops page. It does no I/O, so tests can compare output to declarations without touching disk. `generate-jobs.ts` is the file that writes the results.
- `scripts/docs/marker-block.ts` — Shared write-or-report logic for doc generators that keep a generated block between `<!-- name:start -->` / `<!-- name:end -->` markers inside an otherwise hand-written page. It centralizes marker replacement, prettier formatting, and drift checking so each generator doesn't reimplement them.
- `scripts/docs/module-catalog.ts` — Builds the module catalogue: each module's place in the docs, derived from its own `module.yaml` descriptor and the Markdown pages beside it. It feeds the module map, the "Every module" section of `docs/modules/start.md`, and the `/modules/` VitePress sidebar. A new module shows up in the list and sidebar by declaring a `tier:` and a summary. The map places it using its optional `floor:`. Everything is pure except `readCatalog`, the single disk read, so tests can drive the rest with a virtual module list.
- `scripts/docs/module-descriptor.ts` — This file is the single typed reader for a module's `module.yaml`. The docs generator that colours the module graph and the cross-cutting descriptor test both use it. Sharing one parser stops two hand-rolled parses from drifting apart when a field is added.
- `scripts/docs/module-map.ts` — Renders the "module map" section of `docs/modules/start.md`: every module placed on its architectural floor, followed by a "reach" table. The renderer is pure (entries and edges in, string out) so a test can compare its output to hand-written entries. `generate-module-graph.ts` does the writing. The HTML is complete without JavaScript, and `ModuleMap.vue` only adds click behaviour.
- `scripts/docs/module-registry.ts` — Generates the text of `src/modules.ts`, the single registry of modules for the build. The registry is derived from the folders under `src/modules/` that contain a `module.ts`, so adding a module means adding a folder and removing one means deleting it. Nothing else names modules by hand.
- `scripts/docs/repo-references.ts` — Shared machinery for deciding whether a path cited in a comment or doc still exists in this repo. It backs both `check-references.ts` (every `docs/*.md` page) and the `local/comment-links` ESLint rule (source comments), so the two checkers agree on what counts as a real path. Each caller keeps its own policy on top of these primitives. Markdown resolves `./relative` tokens through VitePress routing and bare paired-repo tokens, and `.ts` comments have their own rules in `scripts/eslint/comment-links.ts`.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
