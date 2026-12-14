---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: scripts/scaffold/
files: 10
updated: 2026-12-14T09:38:16.205640+00:00
---

# scripts/scaffold/

## Purpose

`scripts/scaffold/` implements the `npm run scaffold:module -- <name> [options]` command. It creates a working new module from a template modelled on the example `notes` module: a small admin collection (`name` plus optional `notes`) with list, create, replace, patch and delete behind one gate. It also writes the module's docs page and OpenAPI fragment. It additionally generates the `scenarios/` registry files from the file tree.

## Key parts

- **CLI entry:** `scaffold-module.ts` is the `scaffold:module` command. It writes the module folder and docs page, then runs `regenerate --no-sync` so generated types exist for the first compile. It prints the decisions it can't make for the author.
- **Pure decision layer:**
  - `options.ts` parses argv into a typed `ScaffoldOptions`, or returns a refusal.
  - `names.ts` derives every spelling of the module name once (kebab, camel, Pascal, snake, plural, path, prose). It also holds name validators and scaffold-wide constants.
  - `plan.ts` describes the files to create as pure data: repo-relative paths with unformatted content. Tests can assert it directly.
- **Templates:**
  - `templates-code.ts` holds the runtime-file templates.
  - `templates-contract.ts` generates the module's `openapi.yaml`, a full CRUD contract for one entity. The root assembler completes it.
  - `templates-documentation-tests.ts` holds the docs page and smoke-test templates.
  - Each template is a pure function from names (and sometimes options) to a string.
- **I/O layer:**
  - `apply.ts` checks whether the module can be created, collects names already taken on disk, and writes the planned files. It works under a caller-supplied `root` so tests can use a scratch directory.
  - `format-text.ts` is the formatting seam. The real implementation uses Prettier, and a unit test can pass an identity formatter because Prettier can't load under Jest.
- **Scenario registries:** `scenario-registry.ts` generates six registry files under `scenarios/` from file names and top-level `export const <name>` lines. It never reads bodies, so removing a module is just deleting its files.

## How it connects

The module sits among the repo's script modules (`scripts/`, `scripts/audit/`, `scripts/contracts/`, `scripts/docs/`) and the repository root. The evidence supports these real relationships:

- The scaffolded `openapi.yaml` is a contract fragment that the root assembler completes. Paths and tags reach the root bundle on their own. This ties the output to the contract tooling in `scripts/contracts/`.
- The scaffolder writes a docs page for each new module, which relates it to the documentation tooling in `scripts/docs/`.
- After writing files, `scaffold-module.ts` invokes the `regenerate --no-sync` process, which is the generation step in the wider scripts layer.
- All writes go to the repository root, or to a scratch `root` in tests. They cover the module folder and the `scenarios/` registries.

The provided material doesn't describe how the module uses `scripts/audit/`, so no link is claimed there.

## Where to start

- `scaffold-module.ts`: the CLI flow end to end, from options to plan to apply to regenerate.
- `plan.ts`: the full list of files a new module gets, which is the quickest view of what scaffolding produces. Read `names.ts` next to see the name spellings the templates use.

## Connected modules
```mermaid
flowchart LR
    m_scripts_scaffold["scripts/scaffold/"]
    m_scripts["scripts/<br/>35 files"]
    m_scripts_audit["scripts/audit/<br/>30 files"]
    m_scripts_contracts["scripts/contracts/<br/>45 files"]
    m_scripts_docs["scripts/docs/<br/>19 files"]
    m_scripts_scaffold --- m_scripts
    m_scripts_scaffold --- m_scripts_audit
    m_scripts_scaffold --- m_scripts_contracts
    m_scripts_scaffold --- m_scripts_docs
    style m_scripts_scaffold stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scripts|scripts/]] · [[target-repo_scripts_audit|scripts/audit/]] · [[target-repo_scripts_contracts|scripts/contracts/]] · [[target-repo_scripts_docs|scripts/docs/]]

## Files
- `scripts/scaffold/apply.ts` — The I/O half of the module scaffolder. It checks whether a new module can be created, collects names already taken on disk, and then writes the planned files. All decisions live in the pure sibling files. This file only touches the disk, under a caller-supplied `root` so tests can use a scratch directory.
- `scripts/scaffold/format-text.ts` — Provides the text-formatting step for scaffolding scripts, placed behind a seam. The real implementation uses Prettier, while a unit test can pass an identity formatter instead. Prettier cannot load under Jest because its dynamic imports need a Node flag that Jest does not set.
- `scripts/scaffold/names.ts` — Derives every spelling of a new module's name (kebab, camel, Pascal, snake, plural, path, prose) once from the folder name, so scaffold templates never re-derive their own casing. It also holds name validators and a few scaffold-wide constants.
- `scripts/scaffold/options.ts` — Parses the module scaffolder's command line into a typed `ScaffoldOptions` object. It is pure (`argv` in, options or a refusal out), so the CLI's I/O layer can stay a thin shell around it.
- `scripts/scaffold/plan.ts` — Describes, as pure data, which files scaffolding a new module will create: a list of repo-relative paths with their unformatted content. Because it never touches a disk, a unit test can assert the plan directly. The CLI is left with only the refusal check, the file writes and the process calls.
- `scripts/scaffold/scaffold-module.ts` — CLI entry point for `npm run scaffold:module -- <name> [options]`. It creates a working module from the template (cut from the example module's core), writes the module folder and its docs page, and then runs `regenerate --no-sync` so generated types exist for the first compile. It also prints the decisions it can't make for the author.
- `scripts/scaffold/scenario-registry.ts` — Generates six registry files under `scenarios/` from the file tree rather than hand-maintained lists. It reads only file names and a top-level `export const <name>` line from each file (never the body), so removing a module is just deleting files. The next generation drops the missing entries.
- `scripts/scaffold/templates-code.ts` — Holds the runtime-file templates for a scaffolded module, written as plain template literals. The generated module is a small admin collection (a `name` and optional `notes`) modelled on the `notes` module's core, with keyed list / create / replace / patch / delete behind one gate. Each generated file opens with a header giving its role in any module and then what it does here. Prettier reformats the output, so templates favour readability over final layout.
- `scripts/scaffold/templates-contract.ts` — Generates the text of a scaffolded module's own `openapi.yaml` — the contract fragment that the root assembler completes (paths and tags reach the root bundle on their own). It produces a full CRUD contract for one entity, derived from the module's name spellings and tier.
- `scripts/scaffold/templates-documentation-tests.ts` — Holds the text templates for the documentation page and the smoke tests of a newly scaffolded module. Each export is a pure function that takes the module's names (and sometimes the scaffold options) and returns a string. A scaffolder elsewhere writes that string to disk. The templates are plain template literals, and generated comments avoid backticks.

---
[[target-repo_INDEX|← target-repo index]]
