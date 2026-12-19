---
source: scripts/contracts/authorization-assembly.ts
generated_at: 2026-12-19T06:02:37.236248+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/authorization-assembly.ts

## Purpose
Builds the text of `shared/authorization-keys.generated.yaml` from a root residual file plus one `authorization.yaml` fragment per module (and a kernel/`core` fragment). It is a pure function, so tests can run it over a scratch tree. The script that writes the file is `./authorization-bundle`. It merges by splicing text, not through the YAML AST. This keeps every authored byte and avoids the stringifier re-wrapping or re-quoting scalars, which matters because the PHP twin also reads the file.

## Key elements
- `assembleAuthorizationKeys(sources)`: the only export besides the type below. It reads the root file and checks that three marker comments are present. It orders the sections, builds each fragment's blocks, and returns the assembled text. Actions go in at the `actions:` marker, rules under a single `rules:` line, and sets under a single `sets:` line.
- `AuthorizationSources`: the input interface, with `rootFile`, `kernelFile`, `modulesRoot` and `preferred` (the historical section order).
- Markers (YAML comments in the root file, so it still parses as one document): `# %AUTHORIZATION_ACTIONS%`, `# %AUTHORIZATION_RULES%`, `# %AUTHORIZATION_SETS%`.
- `fragmentBlocks(file, section)` (internal): reads one fragment and returns its `actions` map, `rules` text and `sets` text with headings stripped. Throws if the fragment is missing. Also throws if any rule or set declares a `module` other than the folder it lives in (`core` for the kernel). This is the fail-closed check behind "never outlive its module".
- `actionEntries(file, text, declared)` (internal): splits an `actions:` block into one entry per verb, with the comment lines above each `- verb` item staying attached. Throws on any other line shape, on a trailing comment with no verb, or when the items differ from the verbs the YAML parser read.
- `joinActions(blocks)` (internal): merges verbs across fragments in section order. A verb declared twice with identical text is kept once. If the text differs, it throws and names both files.

## Relationships
- `./fragments`: `readAuthorizationFragment` parses each fragment, giving the structured `rules`, `sets` and `actions` used for the module-attribution and verb cross-checks.
- `./section-order`: `orderSections(preferred, found)` orders the module names plus `core`.
- `../modules-on-disk`: `modulesWith(modulesRoot, 'authorization.yaml')` finds which modules have a fragment.
- `./authorization-bundle`: the writer script that calls this assembler. Its test, `tests/unit/scripts/contracts/authorization-bundle.test.ts`, covers it.
- `./asyncapi-bundles`: the sibling bundler that merges channel maps structurally through the YAML AST. This file deliberately takes the text-splice route instead.

## Notes
- The root file must contain all three markers, or assembly throws.
- Sections are the discovered modules plus `core`, ordered by `preferred`, with extras appended. A module with no fragment simply drops out.
- Rules from all sections are joined with blank lines. Empty `sets` blocks are skipped. If no actions are collected, nothing is spliced in at the actions marker.
- Fragment parsing uses regexes (`ACTIONS_BLOCK` and `SETS_HEADING`). `ACTIONS_BLOCK` expects `rules:` to follow `actions:`, and `SETS_HEADING` expects `sets:` on its own line.
