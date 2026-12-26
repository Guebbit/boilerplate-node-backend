---
source: scripts/contracts/authorization-assembly.ts
source_sha256: ae082893d52b1306083542d3eee26cb7fe604d14e5e3b1b054d7b7f4ee333c7d
context_sha256: 378305da64a4aeb683149b10477a66f0a35da5cf8de8bf4528f53a6c1e6c214b
generated_at: 2026-12-24T23:30:12.242118+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/authorization-assembly.ts

## Purpose
Builds the text of `shared/authorization-keys.generated.yaml` from a root residual file plus one `authorization.yaml` fragment per module and a kernel (`core`) fragment. It is pure, so a test can run it over a scratch tree. The script that writes the file is `./authorization-bundle`. It splices fragments as raw text rather than through the YAML AST (unlike `asyncapi-bundles.ts`). This keeps every authored byte, because a PHP twin also reads the file, and avoids the stringifier re-wrapping or re-quoting.

## Key elements
- `assembleAuthorizationKeys(sources)` is the only runtime export. It reads the root file and requires three marker comments: `# %AUTHORIZATION_ACTIONS%`, `# %AUTHORIZATION_RULES%` and `# %AUTHORIZATION_SETS%`. It splits the root at the markers and orders sections with `orderSections(preferred, [...modulesWith(modulesRoot, 'authorization.yaml'), 'core'])`. It then collects each fragment's blocks and re-emits the root with the merged `actions:`, `rules:` and `sets:` blocks spliced in.
- `AuthorizationSources` (exported interface) has these fields:
  - `rootFile`: the root residual file.
  - `kernelFile`: the app-level rules and sets.
  - `modulesRoot`: a `src/modules` directory, real or scratch.
  - `preferred`: the historical section order.
- `fragmentBlocks(file, section)` (internal) reads a fragment's raw text and strips the `actions:`, `rules:` and `sets:` headings. It throws if the file is missing. It also throws if any parsed rule or set has a `module` different from the section it lives in. This is the fail-closed check behind the "never outlive its module" guarantee.
- `actionEntries(file, text, declared)` (internal) cuts an `actions:` block into one entry per verb, keeping the comment lines above each `- verb` item. It throws on any other kind of line, on a dangling comment, or if the items don't match the verbs the YAML parser read.
- `joinActions(blocks)` (internal) merges verbs across fragments in section order. A verb declared twice with identical text is kept once. A verb declared with different text throws, naming both files.
- Marker and regex constants: `RULES_MARKER`, `SETS_MARKER`, `ACTIONS_MARKER`, `SETS_HEADING`, `ACTIONS_BLOCK` and `ACTION_ITEM`.

## Relationships
- `scripts/contracts/fragments.ts`: `readAuthorizationFragment` supplies the parsed `actions`, `rules` and `sets`. The parsed result is used for validation, and the raw text is what gets spliced.
- `scripts/contracts/section-order.ts`: `orderSections` applies the preferred order and appends extras.
- `scripts/modules-on-disk.ts`: `modulesWith` finds the modules that have an `authorization.yaml`.
- `scripts/contracts/authorization-bundle.ts`: the script that calls this assembler and writes the generated file. It is tested in `tests/unit/scripts/contracts/authorization-bundle.test.ts`.
- `scripts/contracts/asyncapi-bundles.ts`: the sibling bundler that merges structurally through the YAML AST. This file is the text-splice counterpart.

## Notes
- The markers are YAML comments, so the root file still parses as a single document.
- Missing markers, missing fragments and malformed fragments all fail with `[authorization]`-prefixed errors.
- A module deleted from the tree drops out along with its fragment, because modules are discovered on disk and not listed by hand. `core` is always included.
- The `actions:` block in a fragment is optional. Each verb needs a `- verb` item with its reason as a comment above it.
- Trailing and leading newlines around each spliced block are normalized. Fragment text is otherwise unchanged.
