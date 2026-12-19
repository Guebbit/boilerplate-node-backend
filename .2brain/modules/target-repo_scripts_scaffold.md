---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: scripts/scaffold/
files: 10
updated: 2026-12-19T04:54:16.304133+00:00
---

# scripts/scaffold/

## Purpose

`scripts/scaffold/` implements the `npm run scaffold:module -- <name> [options]` command. It creates a working new module from a template modelled on the example `notes` module's core. The output is a small admin collection with list, create, replace, patch and delete behind one gate. It also writes the module's docs page and OpenAPI contract fragment. A second, separate job is generating the `scenarios/` registry files from the file tree.

## Key parts

- **CLI orchestration**
  - `scaffold-module.ts` is the entry point. It writes the module folder and docs page, then runs `regenerate --no-sync` so generated types exist for the first compile. It also prints the decisions the author still has to make.
  - `options.ts` is a pure parser. `argv` goes in, and typed options or a refusal come out.
  - `plan.ts` is pure data. It lists the files to write as a repo-relative path plus unformatted content.
  - `apply.ts` is the only file that touches the disk. It checks whether the module can be created, collects names already taken, and writes the planned files under a caller-supplied `root`. Tests can point `root` at a scratch directory.
- **Naming**
  - `names.ts` derives every spelling of the module name once from the folder name: kebab, camel, Pascal, snake, plural, path and prose. It also holds name validators and scaffold-wide constants. Templates use these spellings and don't re-derive casing.
- **Templates**
  - `templates-code.ts` holds the runtime-file templates. Each generated file opens with a header giving its role in any module, then what it does here.
  - `templates-contract.ts` generates the module's `openapi.yaml` fragment, a full CRUD contract for one entity. The root assembler completes it.
  - `templates-documentation-tests.ts` holds the documentation-page and smoke-test templates. Each export is a pure function from names (and sometimes options) to a string.
- **Formatting seam**
  - `format-text.ts` wraps Prettier. A unit test can pass an identity formatter instead, because Prettier can't load under Jest.
- **Scenario registries**
  - `scenario-registry.ts` generates six registry files under `scenarios/` from file names and each file's top-level `export const <name>` line. It never reads file bodies. Removing a module means deleting its files, and the next generation drops the missing entries.

## How it connects

The dependency graph links this module to the repository root, `scripts/`, `scripts/audit/`, `scripts/contracts/` and `scripts/docs/`. The code in this module supports these relationships:

- It is run through an npm script (`scaffold:module`), so it is wired in from the repository root.
- It runs the `regenerate --no-sync` step after scaffolding. This is the link to the sibling generation tooling under `scripts/`.
- It generates an `openapi.yaml` contract fragment and a docs page. These are presumably the inputs for the `scripts/contracts/` and `scripts/docs/` tooling, but the descriptions here don't confirm that.
- It has no documented dependency on `scripts/audit/`.

## Where to start

- `plan.ts` shows exactly which files a new module gets, with no I/O.
- `scaffold-module.ts` shows how the pieces fit together at runtime. It runs option parsing, the refusal check, the writes and the `regenerate` call in order.

Read `names.ts` next if you are editing any template.

## Connected modules
```mermaid
flowchart LR
    m_scripts_scaffold["scripts/scaffold/"]
    m_scripts["scripts/<br/>40 files"]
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
- `scripts/scaffold/options.ts` — Parses the scaffolder's command line (`npm run scaffold:module -- <name> [options]`) into a typed option set. It is pure: `argv` goes in, and either options or a refusal comes out. This keeps the CLI's I/O layer a thin shell around it.
- `scripts/scaffold/plan.ts` — Describes, as pure data, what scaffolding a new module writes: a list of files (repo-relative path plus unformatted content). Keeping it pure lets a unit test assert the plan without touching disk, so the CLI only handles the refusal check, the writes and the process calls.
- `scripts/scaffold/scaffold-module.ts` — CLI entry point for `npm run scaffold:module -- <name> [options]`. It creates a working module from the template (cut from the example module's core), writes the module folder and its docs page, and then runs `regenerate --no-sync` so generated types exist for the first compile. It also prints the decisions it can't make for the author.
- `scripts/scaffold/scenario-registry.ts` — Generates six registry files under `scenarios/` from the file tree rather than hand-maintained lists. It reads only file names and a top-level `export const <name>` line from each file (never the body), so removing a module is just deleting files. The next generation drops the missing entries.
- `scripts/scaffold/templates-code.ts` — Holds the runtime-file templates for a scaffolded module, written as plain template literals. The generated module is a small admin collection (a `name` and optional `notes`) modelled on the `notes` module's core, with keyed list / create / replace / patch / delete behind one gate. Each generated file opens with a header giving its role in any module and then what it does here. Prettier reformats the output, so templates favour readability over final layout.
- `scripts/scaffold/templates-contract.ts` — Generates the text of a scaffolded module's own `openapi.yaml` — the contract fragment that the root assembler completes (paths and tags reach the root bundle on their own). It produces a full CRUD contract for one entity, derived from the module's name spellings and tier.
- `scripts/scaffold/templates-documentation-tests.ts` — Holds the text templates for the documentation page and the smoke tests of a newly scaffolded module. Each export is a pure function that takes the module's names (and sometimes the scaffold options) and returns a string. A scaffolder elsewhere writes that string to disk. The templates are plain template literals, and generated comments avoid backticks.

---
[[target-repo_INDEX|← target-repo index]]
