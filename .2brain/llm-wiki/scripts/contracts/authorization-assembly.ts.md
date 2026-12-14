---
source: scripts/contracts/authorization-assembly.ts
generated_at: 2026-12-14T07:09:03.001184+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/authorization-assembly.ts

## Purpose
Builds the text of `shared/authorization-keys.generated.yaml` from a root residual file plus one per-module fragment (and a kernel fragment). It is pure, so tests can run it over a scratch tree. The script that writes the file is `./authorization-bundle`. It splices fragments in as **text**, not through the YAML AST, so every authored byte is kept. This matters because the PHP twin also reads the file, and a stringifier could re-wrap or re-quote scalars.

## Key elements
- `assembleAuthorizationKeys({ rootFile, kernelFile, modulesRoot, preferred })` is the only runtime export. It:
  - reads the root file and requires three marker comments: `# %AUTHORIZATION_ACTIONS%`, `# %AUTHORIZATION_RULES%` and `# %AUTHORIZATION_SETS%`;
  - lists sections as modules that have an `authorization.yaml` fragment, plus `core`, ordered by `orderSections`;
  - builds each fragment's blocks, then joins actions, rules and sets and splices them into the root text at the markers (`rules:` and `sets:` headings are re-emitted around the joined blocks).
- `AuthorizationSources` is the exported input interface.
  - `rootFile` holds the preamble, `version`, `actions`, `implies`, `scopes` and the closing note.
  - `kernelFile` holds the app-level rules and sets.
  - `modulesRoot` is a `src/modules`-style directory.
  - `preferred` is the historical section order.
- `fragmentBlocks(file, section)` returns a fragment's `actions` (verb to text map), `rules` and `sets` as raw text with headings stripped. It throws if the fragment is missing. It also throws if any parsed rule or set has a `module` different from `section`, which is the fail-closed check behind "never outlive its module".
- `actionEntries(file, text, declared)` splits an `actions:` block into one entry per `- verb` item, keeping the comment lines above each item. It throws on any other non-blank line, on a trailing comment with no verb, or when the items differ from the verbs the YAML parser read.
- `joinActions(blocks)` merges verbs across fragments in section order. A verb declared twice with identical text is kept once. A verb with different text throws, naming both files.
- Regex and marker constants: `RULES_MARKER`, `SETS_MARKER`, `ACTIONS_MARKER`, `SETS_HEADING`, `ACTIONS_BLOCK`, `ACTION_ITEM`.

## Relationships
- `./fragments`: `readAuthorizationFragment` parses each fragment, giving the `rules`, `sets` and `actions` used for validation.
- `./section-order`: `orderSections` applies the `preferred` order, with extra sections appended.
- `../modules-on-disk`: `modulesWith(modulesRoot, 'authorization.yaml')` discovers which modules have a fragment.
- `./authorization-bundle`: the writer script that calls this assembly. `tests/unit/scripts/contracts/authorization-bundle.test.ts` exercises it.
- `./asyncapi-bundles`: the sibling approach. It merges channel maps structurally through the YAML AST, in contrast to the text splice used here.

## Notes
- A module deleted from the tree drops out along with its fragment, so nothing lists modules by hand.
- Fragment files are expected to start `actions:` (optional) → `rules:` → `sets:` (optional). The `actions:` block runs to the line before `rules:`.
- Actions from all fragments are inserted at the `ACTIONS_MARKER` position in the root file, after the root's own `actions:` items.
- Rules from all fragments are joined by blank lines. Empty `sets` blocks are filtered out.
- The file's header comment points to the `the-seven-bundles` section of the contract-fragmentation build doc and the `where-it-lives` section of the authorization doc for background; fragment parsing itself lives in `./fragments`.
