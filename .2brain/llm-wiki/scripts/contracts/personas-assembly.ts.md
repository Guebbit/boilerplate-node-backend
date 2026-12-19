---
source: scripts/contracts/personas-assembly.ts
source_sha256: a8fe37ca88225412f04a9049168d6fbc090bb4f7017f9ffee812f511ac0b2b51
context_sha256: 815b86d6a4ccfa86d8aac6619aff7d84a871587ae258d4749187b39bd1e194af
generated_at: 2026-12-19T04:29:09.981016+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/personas-assembly.ts

## Purpose
Builds the text of `shared/scenarios/personas.generated.yaml` from a root file plus one per-module persona fragment file. It is pure (reads files, returns a result, writes nothing), so tests can run it over a scratch tree. The script that writes the files is `scripts/contracts/personas-bundle.ts`. Merging is done as text splicing, as in `./authorization-assembly`, so authored comments and Prettier's layout of the `state:` maps are preserved.

## Key elements
- `PERSONA_NAMES_FILE` — constant naming the generated list of account names, relative to the repo root.
- `PersonaSources` — input interface: `rootFile` (header, shared TOTP secret, and accounts no module owns) and `modulesRoot` (a `src/modules` directory, real or scratch).
- `AssembledPersonas` — result interface:
  - `text`: the merged YAML.
  - `names`: every account in file order, which is the order the demo seeds them.
  - `moduleNames`: the accounts that modules contributed, in file order.
- `assemblePersonas({ rootFile, modulesRoot })` — the main function:
  - It reads the root file's lines and finds each module's persona fragment via `modulesWith`.
  - For each account block in a fragment, it reads the `after:` anchor, then splices the block in right after the anchor account's block. The `after:` line itself is dropped from the output.
  - It prepends `GENERATED_HEADER`, then parses the result with `yaml` to get the account names.
- `accountBlocks` (internal) — finds account blocks by matching a 4-space-indented `name:` line. Each block ends at the next block's start, or before the file's trailing blank lines.
- `GENERATED_HEADER`, `ACCOUNT_LINE`, `AFTER_LINE` (internal) — the generated-file notice and the two line regexes.

## Relationships
- `scripts/contracts/personas-bundle.ts` is the script that writes the generated files from this file's output. It is covered by `tests/unit/scripts/contracts/personas-bundle.test.ts`.
- `scripts/modules-on-disk.ts` provides `modulesWith(modulesRoot, <fragment file name>)`, which lists the modules that have a fragment.
- `scripts/prune-stray-generated.ts` and its test (`tests/unit/scripts/prune-stray-generated.test.ts`) are graph neighbors. Nothing in this file shows how they interact with it.

## Notes
- A fragment is `accounts:` with one block per account. Each block must open with `after: <account>`.
- `assemblePersonas` throws an `Error` that names the file in three cases:
  - a block does not open with `after:`;
  - an account name is declared twice (including a clash with an earlier-spliced block);
  - an `after:` target is not declared anywhere.
- Fragments are spliced in the order `modulesWith` returns them. A later fragment can anchor on an account an earlier fragment added.
- Both `ACCOUNT_LINE` and `AFTER_LINE` assume fixed indentation: 4 spaces for account names and 8 for `after:`. Differently indented YAML is not recognized.
- Nothing lists modules by hand. A module that is deleted drops out with its fragment.
- The `as` cast on `parseYaml` only narrows the `any` result. Beyond the YAML parsing itself, it does no validation of the account shape.
