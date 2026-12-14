---
source: scripts/scaffold/apply.ts
source_sha256: 97bf03434291bceb337cb49421e27b1b8dcb6866fd815bed1835ee34692a979e
context_sha256: 8dc8ebc8ce0fbce09722af527f3fa3b785dbd874706e6f5344f2c537ad0db835
generated_at: 2026-12-14T07:23:39.642304+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/apply.ts

## Purpose
The I/O half of the module scaffolder. It checks whether a new module can be created, collects names already taken on disk, and then writes the planned files. All decisions live in the pure sibling files. This file only touches the disk, under a caller-supplied `root` so tests can use a scratch directory.

## Key elements
- `applyScaffold(root, options, formatText)`: the entry point. It builds a plan with `planModule(options, labelledFields(root))` and calls `refusalsFor`. If there are any problems, it throws one `Error` with the reasons joined by newlines and writes nothing. Otherwise it writes every `plan.files` entry and returns the plan.
- `refusalsFor(root, plan)`: exported. Returns a list of human-readable refusals:
  - `src/modules/<kebab>/` already exists.
  - `docs/modules/<kebab>.md` already exists.
  - The plan's schema names collide with schemas in other modules' contracts. The message suggests passing `--entity <Name>`.
- `takenSchemaNames(root)` (private): collects every key under `components.schemas` from each module's contract fragment, read with `readModuleFragment`.
- `labelledFields(root)` (private): collects the keys of `validation.attributes` from the shared English dictionary and from each module's own English dictionary. A missing `validation` or `attributes` is treated as empty.
- `writePlanned(root, relative, content, formatText)` (private): creates the parent folder, formats the content, and writes the file.

## Relationships
- `scripts/scaffold/plan.ts`: supplies `planModule`, `collidingSchemas` and the `ScaffoldPlan` type. `apply.ts` runs them and acts on the result.
- `scripts/scaffold/options.ts`: supplies the `ScaffoldOptions` type for input.
- `scripts/scaffold/format-text.ts`: supplies the `FormatText` type. The formatter is injected, not imported as an implementation.
- `scripts/modules-on-disk.ts`: `modulesWith` lists the module folders that contain a given file.
- `scripts/contracts/fragments.ts`: `readModuleFragment` reads a module's contract fragment.
- `scripts/scaffold/scaffold-module.ts`: a neighbor in the graph. The file shown does not import it, so no interaction is visible here.
- `tests/unit/scripts/scaffold/apply.test.ts`: tests this file against a scratch root.
- `tests/unit/scripts/mutation/ci/waves.test.ts`: a graph neighbor. The file shown does not show how they interact.

## Notes
- `formatText` is required, not defaulted. This keeps Prettier out of this file, and tests can pass an identity function.
- All refusals are checked before any write, so a refused scaffold leaves the disk untouched. A failure partway through writing is not handled and can leave a partial module.
- `labelledFields` is computed before the refusal check, and it reads and parses every dictionary with `JSON.parse`.
- Paths are hardcoded relative to `root`: `src/modules` and `docs/modules`.
