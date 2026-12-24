---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: scripts/scaffold/
files: 10
updated: 2026-12-24T04:43:19.623416+00:00
---

# scripts/scaffold/

## Purpose

`scripts/scaffold/` generates new modules for the repository. It backs `npm run scaffold:module -- <name> [options]`. The command creates a working admin-collection module from a template, cut from the example module's core and modelled on the `notes` module. It also writes the module's docs page. The module also generates the `scenarios/` registry files from the file tree. Decisions are kept in pure files, and disk access is confined to a few thin ones.

## Key parts

- **CLI entry point**: `scaffold-module.ts` ties the flow together.
  - It writes the module folder and its docs page.
  - It runs `regenerate --no-sync` so generated types exist for the first compile.
  - It prints the decisions the author still has to make.
- **Pure planning**:
  - `options.ts` parses `argv` into typed options or a refusal.
  - `names.ts` derives every spelling of the module name once (kebab, camel, Pascal, snake, plural, path, prose). It also holds the name validators and scaffold-wide constants.
  - `plan.ts` describes the files to write as data: repo-relative path plus unformatted content.
- **Templates**: plain template-literal functions that take the module's names, and sometimes the options, and return strings.
  - `templates-code.ts` holds the runtime files.
  - `templates-contract.ts` holds the module's `openapi.yaml` fragment, which the root assembler later completes.
  - `templates-documentation-tests.ts` holds the docs page and smoke tests.
- **I/O**:
  - `apply.ts` checks whether the module can be created, collects names already taken on disk, and writes the planned files. It works under a caller-supplied `root`, so tests can use a scratch directory.
  - `format-text.ts` is the formatting seam. The real implementation uses Prettier. Tests can pass an identity formatter, because Prettier can't load under Jest.
- **Registries**: `scenario-registry.ts` generates six registry files under `scenarios/`. It reads only file names and a top-level `export const <name>` line, never file bodies, so removing a module just means deleting files.

## How it connects

- The code only shows the scaffolder's relationships to the repository root and the neighbouring `scripts/` modules at a high level.
- It sits under `scripts/` alongside `scripts/audit/`, `scripts/contracts/` and `scripts/docs/`.
- The generated module's `openapi.yaml` is a fragment that the root contract assembler completes. That is how its paths and tags reach the root bundle without manual wiring.
- `scaffold-module.ts` runs `regenerate --no-sync` after writing files, which produces the generated types.
- The generated documentation page and module files are written into the repository root's module and docs locations.
- The inputs don't say which specific files in `scripts/audit/`, `scripts/contracts/` or `scripts/docs/` the code touches.

## Where to start

- `scaffold-module.ts`: the CLI flow from options to writes to `regenerate`.
- `plan.ts`: the full list of files a new module gets, which shows the scaffolder's output at a glance. Then read `names.ts` to see the name spellings the templates use.

## Connected modules
```mermaid
flowchart LR
    m_scripts_scaffold["scripts/scaffold/"]
    m_scripts["scripts/<br/>50 files"]
    m_scripts_audit["scripts/audit/<br/>27 files"]
    m_scripts_contracts["scripts/contracts/<br/>45 files"]
    m_scripts_docs["scripts/docs/<br/>19 files"]
    m_scripts_scaffold --- m_scripts
    m_scripts_scaffold --- m_scripts_audit
    m_scripts_scaffold --- m_scripts_contracts
    m_scripts_scaffold --- m_scripts_docs
    style m_scripts_scaffold stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_audit|scripts/audit/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]]

## Files
- `scripts/scaffold/apply.ts` — The I/O half of the module scaffolder. It checks whether a new module can be created, collects names already taken on disk, and then writes the planned files. All decisions live in the pure sibling files. This file only touches the disk, under a caller-supplied `root` so tests can use a scratch directory.
- `scripts/scaffold/format-text.ts` — Provides the text-formatting step for scaffolding scripts, placed behind a seam. The real implementation uses Prettier, while a unit test can pass an identity formatter instead. Prettier cannot load under Jest because its dynamic imports need a Node flag that Jest does not set.
- `scripts/scaffold/names.ts` — Derives every spelling of a new module's name (kebab, camel, Pascal, snake, plural, path, prose) once from the folder name, so scaffold templates never re-derive their own casing. It also holds name validators and a few scaffold-wide constants.
- `scripts/scaffold/options.ts` — Parses the scaffolder's command line (`npm run scaffold:module -- <name> [options]`) into a typed option set. It is pure: `argv` goes in, and either options or a refusal comes out. This keeps the CLI's I/O layer a thin shell around it.
- `scripts/scaffold/plan.ts` — Describes, as pure data, what scaffolding a new module writes: a list of files (repo-relative path plus unformatted content). Keeping it pure lets a unit test assert the plan without touching disk, so the CLI only handles the refusal check, the writes and the process calls.
- `scripts/scaffold/scaffold-module.ts` — CLI entry point for `npm run scaffold:module -- <name> [options]`. It creates a working module from the template (cut from the example module's core), writes the module folder and its docs page, and then runs `regenerate --no-sync` so generated types exist for the first compile. It also prints the decisions it can't make for the author.
- `scripts/scaffold/scenario-registry.ts` — Generates six registry files under `scenarios/` from the file tree rather than hand-maintained lists. It reads only file names and a top-level `export const <name>` line from each file (never the body), so removing a module is just deleting files. The next generation drops the missing entries.
- `scripts/scaffold/templates-code.ts` — Holds the runtime-file templates for a scaffolded module, written as plain template literals. The generated module is a small admin collection (a `name` and optional `notes`) modelled on the `notes` module's core, with keyed list / create / replace / patch / delete behind one gate. Each generated file opens with a header giving its role in any module and then what it does here. Prettier reformats the output, so templates favour readability over final layout.
- `scripts/scaffold/templates-contract.ts` — Generates the text of a scaffolded module's own `openapi.yaml`: the contract fragment that the root assembler later completes, so the module's paths and tags reach the root bundle without manual wiring. It is a string template parameterised by the module's name spellings and tier.
- `scripts/scaffold/templates-documentation-tests.ts` — Holds the text templates for the documentation page and the smoke tests of a newly scaffolded module. Each export is a pure function that takes the module's names (and sometimes the scaffold options) and returns a string. A scaffolder elsewhere writes that string to disk. The templates are plain template literals, and generated comments avoid backticks.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
