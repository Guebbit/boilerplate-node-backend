---
source: scripts/contracts/authorization-assembly.ts
source_sha256: ae082893d52b1306083542d3eee26cb7fe604d14e5e3b1b054d7b7f4ee333c7d
context_sha256: 378305da64a4aeb683149b10477a66f0a35da5cf8de8bf4528f53a6c1e6c214b
generated_at: 2026-12-19T04:27:05.603675+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/authorization-assembly.ts

## Purpose
Builds the text of `shared/authorization-keys.generated.yaml` from a root residual file plus one `authorization.yaml` fragment per module (and a kernel/`core` fragment). It is pure, so a test can run it over a scratch tree. The script that writes the file is `./authorization-bundle`. It splices fragments as raw text rather than through the YAML AST (unlike `asyncapi-bundles.ts`). This keeps every authored byte, because the PHP twin also reads the file, and avoids stringifier re-wrapping or re-quoting.

## Key elements
- `assembleAuthorizationKeys(sources)` is the only export. It reads the root file and checks that all three markers are present. It orders the sections, reads each fragment, and returns the assembled text.
- `AuthorizationSources` is the input interface:
  - `rootFile`: the root residual file.
  - `kernelFile`: the app-level `core` fragment.
  - `modulesRoot`: a `src/modules` directory, real or scratch.
  - `preferred`: the historical section order.
- `RULES_MARKER`, `SETS_MARKER`, `ACTIONS_MARKER` are YAML-comment placeholders in the root file (`# %AUTHORIZATION_RULES%`, `..._SETS%`, `..._ACTIONS%`). Actions are inserted at the actions marker. The `rules:` and `sets:` headings are written by the assembler, with each section's text spliced in under them.
- `fragmentBlocks(file, section)` (internal) returns a fragment's `actions` entries, `rules` text and `sets` text, with headings stripped. It throws if the fragment is missing. It also throws if any rule or set declares a `module` different from the section it lives in (the fail-closed check).
- `actionEntries(file, text, declared)` (internal) splits an `actions:` block into one entry per verb, keeping the comment lines above each `- verb` item. It throws on any other line shape, on a dangling comment, or if the items differ from the verbs the YAML parser read.
- `joinActions(blocks)` (internal) merges verbs across fragments. A verb declared with identical text is kept once. A verb declared with different text throws, naming both files.

## Relationships
- `./section-order`: `orderSections(preferred, ...)` orders the module names plus `core`. Preferred sections come first and extras are appended.
- `../modules-on-disk`: `modulesWith(modulesRoot, ...)` discovers which modules have a fragment file, so a deleted module drops out with its fragment.
- `./fragments`: `readAuthorizationFragment` parses a fragment, giving `rules`, `sets` and `actions` with their `module` fields. The assembler uses it to validate the raw text.
- `./authorization-bundle`: the writer script that calls this assembler. Its unit test is `tests/unit/scripts/contracts/authorization-bundle.test.ts`.
- `./asyncapi-bundles`: the sibling bundler for channel maps, which uses structural AST merging instead of text splicing.

## Notes
- Fragments are located as `<modulesRoot>/<module>/authorization.yaml`. The `core` section uses `kernelFile`.
- Rules from all sections are joined with a blank line between them. Empty `sets` blocks are filtered out.
- Handling of `\r\n` is partial: the regexes tolerate CRLF, but the output joins with `\n`.
- The root file must be valid for splitting. Each marker is split on with `String.split`, so a marker that appears more than once, or out of the order actions → rules → sets, would give wrong output. The code does not check for this.
