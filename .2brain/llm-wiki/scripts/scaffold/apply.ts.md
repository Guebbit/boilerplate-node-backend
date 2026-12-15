---
source: scripts/scaffold/apply.ts
source_sha256: 97bf03434291bceb337cb49421e27b1b8dcb6866fd815bed1835ee34692a979e
context_sha256: 8dc8ebc8ce0fbce09722af527f3fa3b785dbd874706e6f5344f2c537ad0db835
generated_at: 2026-12-14T10:13:05.277385+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/apply.ts

## Purpose
The I/O half of the module scaffolder. It refuses to proceed if the target module already exists or its schema names collide, then writes the planned files to disk. All decisions live in the pure sibling files; this one only touches the filesystem, under a caller-supplied `root` so tests can use a scratch directory.

## Key elements
- `applyScaffold(root, options, formatText)`: Builds a plan with `planModule`, checks `refusalsFor`, and throws one `Error` (reasons joined by newlines) if there are any problems. Otherwise it writes every planned file and returns the `ScaffoldPlan`. It writes nothing when it refuses.
- `refusalsFor(root, plan)`: Exported. Returns human-readable refusal strings for these cases:
  - `src/modules/<kebab>/` already exists.
  - `docs/modules/<kebab>.md` already exists.
  - Schema names that `collidingSchemas` reports as already declared in another module's contract. The message suggests `--entity <Name>`.
- `takenSchemaNames(root)` (private): Collects every `components.schemas` key from each module's contract fragment under `src/modules`.
- `labelledFields(root)` (private): Collects `validation.attributes` keys from the shared English locale dictionary and each module's own English locale dictionary. It is passed to `planModule` so the scaffold labels only fields nothing else labels.
- `writePlanned(...)` (private): Creates the parent directory, formats the content with `formatText`, and writes the file.

## Relationships
- `./options`: supplies the `ScaffoldOptions` type.
- `./plan`: supplies `planModule`, `collidingSchemas` and the `ScaffoldPlan` type.
- `./format-text`: supplies the `FormatText` type. It is injected, not imported as an implementation.
- `../modules-on-disk`: `modulesWith` finds the module folders that have a given file.
- `../contracts/fragments`: `readModuleFragment` reads each module's contract fragment.
- `./scaffold-module`: related through the dependency graph. Nothing in this file shows how it uses `applyScaffold`.
- `tests/unit/scripts/scaffold/apply.test.ts`: exercises this file against a scratch root.
- `tests/unit/scripts/mutation/ci/waves.test.ts`: related through the dependency graph. The file shows no direct interaction.

## Notes
- `formatText` is deliberately a required parameter with no default. This keeps the file from loading Prettier itself, and tests can pass an identity function.
- Refusals are all collected and reported together, and the checks run before any write. Writing itself is sequential and unguarded, so a failure partway through (e.g. an I/O error) could leave some files written.
- `labelledFields` reads and parses each English locale dictionary directly and assumes the files are valid JSON. `validation` and `validation.attributes` may be absent.
