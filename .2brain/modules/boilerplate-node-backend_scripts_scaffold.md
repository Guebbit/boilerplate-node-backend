---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: scripts/scaffold/
files: 10
updated: 2026-12-29T05:31:10.775503+00:00
---

# scripts/scaffold/

## Purpose

`scripts/scaffold/` is the tooling behind `npm run scaffold:module -- <name> [options]`. It creates a working new module from a template modelled on the `notes` module's core, cut down to an admin collection. It also generates the scenario registry files from the file tree. The design splits decisions from I/O. Parsing, naming and planning are pure. Only a thin layer touches the disk or runs processes.

## Key parts

- **CLI entry point**
  - `scaffold-module.ts` runs the whole flow. It writes the module folder and its docs page, then runs `regenerate --no-sync` so generated types exist for the first compile. It also prints the decisions it can't make for the author.
- **Pure decision layer**
  - `options.ts` parses `argv` into typed options, or a refusal.
  - `names.ts` derives every spelling of the module name (kebab, camel, Pascal, snake, plural, path, prose) once. It also holds name validators and scaffold-wide constants.
  - `plan.ts` describes the output as pure data: a list of repo-relative paths with unformatted content. Unit tests can assert on it without touching disk.
- **I/O layer**
  - `apply.ts` checks whether the module can be created, collects names already taken on disk, and writes the planned files. It works under a caller-supplied `root`, so tests can use a scratch directory.
  - `format-text.ts` is the formatting seam. The real version uses Prettier. Tests pass an identity formatter because Prettier's dynamic imports can't load under Jest.
- **Templates** (plain template literals, each a pure function of the names and options)
  - `templates-code.ts` holds the runtime source files. They cover a collection with list, create, replace, patch and delete behind one permission gate.
  - `templates-contract.ts` generates the module's `openapi.yaml` fragment. The root assembler completes it later, so no manual wiring is needed.
  - `templates-documentation-tests.ts` holds the docs page and smoke test templates.
- **Registry generation**
  - `scenario-registry.ts` generates six registry files under `scenarios/` from file names and a top-level `export const <name>` line. It never reads file bodies. Removing a module is just deleting files, and the next generation drops the missing entries.

## How it connects

The listed dependencies are `scripts/`, `scripts/audit/`, `scripts/contracts/` and `scripts/docs/`. The evidence supports only these relationships:

- The scaffolder is invoked as an npm script, so it sits within the wider `scripts/` tooling.
- The scaffolder runs `regenerate --no-sync` after writing files so generated types exist.
- The generated `openapi.yaml` is a fragment that the root assembler completes. This ties it to the contract tooling, which is likely `scripts/contracts/`.
- The scaffolder writes a docs page for each new module, which is likely why `scripts/docs/` is linked.
- The link to `scripts/audit/` isn't described in the supplied file summaries.

## Where to start

- `scaffold-module.ts` shows the end-to-end flow.
- `plan.ts` shows exactly what a new module consists of. Read it with `names.ts` to see how the name spellings feed the templates.

## Connected modules
```mermaid
flowchart LR
    m_scripts_scaffold["scripts/scaffold/"]
    m_scripts["scripts/<br/>22 files"]
    m_scripts_audit["scripts/audit/<br/>27 files"]
    m_scripts_contracts["scripts/contracts/<br/>47 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_scripts_scaffold --- m_scripts
    m_scripts_scaffold --- m_scripts_audit
    m_scripts_scaffold --- m_scripts_contracts
    m_scripts_scaffold --- m_scripts_docs
    style m_scripts_scaffold stroke-width:3px
```

[[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_audit|scripts/audit/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]]

## Files
- `scripts/scaffold/apply.ts` — The I/O half of the module scaffolder. It checks whether a new module can be created, collects names already taken on disk, and then writes the planned files. All decisions live in the pure sibling files. This file only touches the disk, under a caller-supplied `root` so tests can use a scratch directory.
- `scripts/scaffold/format-text.ts` — Provides the text-formatting step for scaffolding scripts, placed behind a seam. The real implementation uses Prettier, while a unit test can pass an identity formatter instead. Prettier cannot load under Jest because its dynamic imports need a Node flag that Jest does not set.
- `scripts/scaffold/names.ts` — Derives every spelling of a new module's name (kebab, camel, Pascal, snake, plural, path, prose) once from the folder name, so scaffold templates never re-derive their own casing. It also holds name validators and a few scaffold-wide constants.
- `scripts/scaffold/options.ts` — Parses the scaffolder's command line (`npm run scaffold:module -- <name> [options]`) into a typed option set. It is pure: `argv` goes in, and either options or a refusal comes out. This keeps the CLI's I/O layer a thin shell around it.
- `scripts/scaffold/plan.ts` — Describes, as pure data, what scaffolding a new module writes: a list of files (repo-relative path plus unformatted content). Keeping it pure lets a unit test assert the plan without touching disk, so the CLI only handles the refusal check, the writes and the process calls.
- `scripts/scaffold/scaffold-module.ts` — CLI entry point for `npm run scaffold:module -- <name> [options]`. It creates a working module from the template (cut from the example module's core), writes the module folder and its docs page, and then runs `regenerate --no-sync` so generated types exist for the first compile. It also prints the decisions it can't make for the author.
- `scripts/scaffold/scenario-registry.ts` — Generates six registry files under `scenarios/` from the file tree rather than hand-maintained lists. It reads only file names and a top-level `export const <name>` line from each file (never the body), so removing a module is just deleting files. The next generation drops the missing entries.
- `scripts/scaffold/templates-code.ts` — Holds the runtime source files of a scaffolded module as plain template literals. The output is modelled on the `notes` module's core, cut down to an admin collection. It has a name and optional notes, and list, create, replace, patch and delete sit behind one permission gate. Each generated file opens with a header giving its role in any module and then what it does here. Prettier reformats the output, so the templates favour readability over final layout.
- `scripts/scaffold/templates-contract.ts` — Generates the text of a scaffolded module's own `openapi.yaml`: the contract fragment that the root assembler later completes, so the module's paths and tags reach the root bundle without manual wiring. It is a string template parameterised by the module's name spellings and tier.
- `scripts/scaffold/templates-documentation-tests.ts` — Holds the text templates for the documentation page and the smoke tests of a newly scaffolded module. Each export is a pure function that takes the module's names (and sometimes the scaffold options) and returns a string. A scaffolder elsewhere writes that string to disk. The templates are plain template literals, and generated comments avoid backticks.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
