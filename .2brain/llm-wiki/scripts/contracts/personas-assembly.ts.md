---
source: scripts/contracts/personas-assembly.ts
source_sha256: a8fe37ca88225412f04a9049168d6fbc090bb4f7017f9ffee812f511ac0b2b51
context_sha256: 815b86d6a4ccfa86d8aac6619aff7d84a871587ae258d4749187b39bd1e194af
generated_at: 2026-12-24T23:31:39.401240+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/personas-assembly.ts

## Purpose
Builds the text of `shared/scenarios/personas.generated.yaml` from a root file plus one fragment file per module. It is pure (it only reads files and returns a result), so tests can run it over a scratch tree. The script that writes the files is `./personas-bundle`. The merge is done as text rather than as parsed YAML, so every authored byte is kept, including comments and Prettier's layout of the `state:` maps.

## Key elements
- `PERSONA_NAMES_FILE`: the path `scenarios/persona-names.generated.ts`, relative to the repo root, documented in the source as the generated list of account names.
- `PersonaSources`: the input, made of `rootFile` (the header, the shared TOTP secret, and accounts no module owns) and `modulesRoot` (a `src/modules` directory).
- `AssembledPersonas`: the output.
  - `text` is the merged file.
  - `names` lists every account in file order, which is the order the demo seeds them in.
  - `moduleNames` lists the accounts that modules brought, in file order.
- `assemblePersonas({ rootFile, modulesRoot })`: the main function.
  - It reads the root file's lines.
  - For each module that has a persona fragment file, it splices each account block in right after the account named by that block's `after:` line.
  - It drops the `after:` line from the output.
  - It prepends the `GENERATED_HEADER` notice.
  - It parses the result with `yaml` to get the account names.
- `accountBlocks` (internal): finds each account's `[start, end)` line range. An account starts at a line matching `ACCOUNT_LINE` (4-space indent, `name:`). The last block stops before trailing blank lines.
- `GENERATED_HEADER`, `ACCOUNT_LINE`, `AFTER_LINE` (internal): the notice text and the two line-matching regexes. `AFTER_LINE` expects `after:` at an 8-space indent.

## Relationships
- `./personas-bundle` is the caller that writes the generated files. Its test, `tests/unit/scripts/contracts/personas-bundle.test.ts`, exercises this assembly.
- `../modules-on-disk` supplies `modulesWith(modulesRoot, <fragment file name>)`, which finds the modules that have a fragment.
- `scripts/prune-stray-generated.ts` and its test are listed as graph neighbors. This file shows no direct interaction with them.

## Notes
- Errors are thrown with a `[personas] <file>:` prefix in three cases:
  - a block's second line is not `after: <account>`;
  - an account name is declared twice (including a clash with the root file or an earlier module);
  - an `after` target is not declared by anyone.
- Blocks are spliced in one at a time. A later block can follow an account that an earlier module added.
- Fragment modules are processed in the order `modulesWith` returns them, and the final account order depends on that.
- Deleting a module removes its accounts, since nothing lists modules by hand.
- Only the `after:` line of each block (the second line) is filtered out. It is expected on every block, and a missing one raises an error.
- The `yaml` parse of the merged text checks that it is valid YAML and supplies `names`.
