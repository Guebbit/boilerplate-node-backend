---
source: scripts/contracts/personas-assembly.ts
generated_at: 2026-12-14T07:14:09.856600+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/personas-assembly.ts

## Purpose
Builds the text of `shared/scenarios/personas.generated.yaml` by splicing per-module persona fragments into a root file. It is pure (reads files, returns text), so tests can run it over a scratch tree. The script that writes the output files is `./personas-bundle`. Splicing is done on raw text, so authored comments and Prettier's layout of the `state:` maps survive.

## Key elements
- `PERSONA_NAMES_FILE` — the constant `scenarios/persona-names.generated.ts`, relative to the repo root, naming the generated list of account names.
- `PersonaSources` — input type: `rootFile` (the root YAML: header, shared TOTP secret, accounts no module owns) and `modulesRoot` (a `src/modules` directory, real or scratch).
- `AssembledPersonas` — result type: `text` (the full generated YAML), `names` (all accounts in file order, which is the demo's seeding order), `moduleNames` (accounts that came from modules, in file order).
- `assemblePersonas({ rootFile, modulesRoot })` — the main export. It reads the root file and splices each module fragment's account blocks after the account named by `after:`. Then it prepends the generated-file header, parses the result with `yaml`, and derives the names.
- `accountBlocks` (internal) — finds account blocks in a file's lines by matching a 4-space-indented `name:` line. A block ends where the next begins, or before the trailing blank lines.
- `GENERATED_HEADER`, `ACCOUNT_LINE`, `AFTER_LINE` (internal) — the "do not edit" notice and the two line-matching regexes.

## Relationships
- `modulesWith` from `../modules-on-disk` supplies the modules that have a fragment file. A module removed from the tree drops out with its fragment, so nothing lists modules by hand.
- `./personas-bundle` is the caller that writes the generated files from the result. `tests/unit/scripts/contracts/personas-bundle.test.ts` covers it, and the pure design lets it use scratch trees.
- `scripts/prune-stray-generated.ts` and its test are graph neighbors. Nothing in this file calls them directly.

## Notes
- Each fragment account block must start with `after: <account>`. The `after:` line places the block and is removed from the output.
- It throws an `Error` naming the fragment file when:
  - a block lacks `after:`;
  - an account name is already declared, either in the root or in an earlier fragment;
  - the `after` target is not declared anywhere.
- Fragments are applied in module order, and each block is inserted right after the end of its anchor. A later fragment can therefore anchor on an account an earlier one added, and the check for a duplicate name also sees accounts added earlier.
- Accounts are matched by a regex that expects 4-space indentation under `accounts:`, and `after:` at 8 spaces. Other layouts are not recognised.
- The result is parsed with `yaml` (YAML 1.2). The cast to `{ accounts: Record<string, unknown> }` assumes the root file has an `accounts` map.
