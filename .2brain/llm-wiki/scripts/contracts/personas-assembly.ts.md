---
source: scripts/contracts/personas-assembly.ts
generated_at: 2026-12-14T10:03:49.992706+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/personas-assembly.ts

## Purpose

Builds the text of `shared/scenarios/personas.generated.yaml` by splicing together a root file and one per-module persona fragment (a `personas.yaml` inside each module folder). It is pure (it only reads files and returns data), so a test can run it over a scratch tree. The script that writes the output files is `./personas-bundle`. Splicing is done as text rather than by parsing and re-serializing YAML. This keeps every authored byte, including comments and Prettier's layout of the `state:` maps.

## Key elements

- `PERSONA_NAMES_FILE` – constant `'scenarios/persona-names.generated.ts'`, the generated list of account names, relative to the repo root.
- `PersonaSources` – input type: `rootFile` (header, shared TOTP secret, accounts no module owns) and `modulesRoot` (a `src/modules` directory, real or a test's scratch tree).
- `AssembledPersonas` – result type:
  - `text`: the merged YAML.
  - `names`: every account, in file order (the order the demo seeds them).
  - `moduleNames`: the accounts that came from modules, in file order.
- `assemblePersonas({ rootFile, modulesRoot })` – the main function.
  1. It reads the root file's lines.
  2. For each module that has a persona fragment (found via `modulesWith`), it splits the fragment into account blocks.
  3. Each block is inserted right after the account named by its `after:` line. The `after:` line itself is dropped from the output.
  4. It prepends `GENERATED_HEADER`.
  5. It parses the result with `yaml` to get the account names.
- `accountBlocks` (internal) – finds account starts with `ACCOUNT_LINE` (4-space indent, `name:` with nothing after the colon). Each block runs to the next start, or to the last non-blank line.
- `GENERATED_HEADER`, `ACCOUNT_LINE`, `AFTER_LINE` (internal) – the "do not edit" notice and the two line regexes. `AFTER_LINE` expects 8-space indent.

## Relationships

- `./personas-bundle` is the writer script that calls this module. `tests/unit/scripts/contracts/personas-bundle.test.ts` covers it, and the pure design lets it run against scratch trees.
- `../modules-on-disk` supplies `modulesWith(modulesRoot, <fragment file name>)`, which finds the modules that have a fragment.
- `scripts/prune-stray-generated.ts` and its test appear as graph neighbors. This file does not import them, so no direct interaction is visible here.

## Notes

- A fragment is `accounts:` with one block per account. Each block must start with `after: <account>`.
- Errors are thrown with a `[personas] <file>:` prefix in three cases:
  - a block does not open with `after:`;
  - an account name is already declared, in the root or an earlier fragment;
  - the `after` target is not declared.
- Fragments are applied in the order `modulesWith` returns them. A block can follow an account added by an earlier fragment, because anchors are looked up in the growing `lines` array.
- A module deleted from the tree drops out along with its fragment, so nothing lists modules by hand.
- Inserted blocks are placed at the anchor block's `end`, so they come after the anchor and before the anchor's next sibling.
- `after:` is read from the line immediately after the account line (`block.start + 1`) and removed by filtering that same index.
- The `yaml` parse also acts as a validity check on the merged output.
