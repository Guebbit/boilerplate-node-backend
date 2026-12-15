---
source: scripts/contracts/authorization-assembly.ts
generated_at: 2026-12-14T09:58:31.029954+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/authorization-assembly.ts

## Purpose
Builds the text of `shared/authorization-keys.generated.yaml` from a root residual file plus one per-module authorization fragment (and a kernel/`core` fragment). It is pure, so tests can run it over a scratch tree. The script that actually writes the file is `./authorization-bundle`. It splices fragments as raw text, not through the YAML AST. This keeps every authored byte (no re-wrapping or re-quoting), which matters because the PHP twin reads the same file.

## Key elements
- `assembleAuthorizationKeys({ rootFile, kernelFile, modulesRoot, preferred })` (exported): the main entry point. It reads the root file and requires three marker comments in it. It orders the sections, loads each fragment's blocks, and returns the assembled string.
- `AuthorizationSources` (exported interface): the input shape. `rootFile` holds the preamble, `version`, `actions`, `implies`, `scopes` and the closing note. `kernelFile` holds the app-level rules and sets. `modulesRoot` is a `src/modules` directory. `preferred` is the historical section order.
- Markers: `# %AUTHORIZATION_ACTIONS%`, `# %AUTHORIZATION_RULES%` and `# %AUTHORIZATION_SETS%`. Each is a YAML comment in the root file. Actions go right after the root's last `actions:` item. Rules and sets go where their markers sit.
- `fragmentBlocks(file, section)`: reads a fragment and returns its `actions` (a verb→text map), its `rules` text and its `sets` text, with headings stripped. It throws if the fragment is missing. It also throws if any rule or set declares a `module` other than the section it lives in.
- `actionEntries(file, text, declared)`: splits an `actions:` block into one entry per `- verb` item, with the comment lines above each item kept alongside it. It throws on any other line shape, on a dangling comment, or if the items differ from the verbs the YAML parser read.
- `joinActions(blocks)`: merges verbs across fragments in section order. A verb declared in several fragments is kept once if the text is identical. It throws, naming both files, if the reasons differ.

## Relationships
- `./fragments`: `readAuthorizationFragment` parses each fragment. Its `rules`, `sets` and `actions` are used for the module-attribution check and the verb cross-check.
- `./section-order`: `orderSections(preferred, found)` orders the module names, with `core` added to the discovered list.
- `../modules-on-disk`: `modulesWith(modulesRoot, 'authorization.yaml')` discovers which modules have a fragment.
- `./authorization-bundle`: the writer script that calls this assembly. Its unit test is `tests/unit/scripts/contracts/authorization-bundle.test.ts`.
- `./asyncapi-bundles`: the contrast case. It merges channel maps structurally through the YAML AST. This file splices text instead.

## Notes
- Fragments are discovered, not listed by hand. A deleted module drops out together with its fragment.
- Sections not in `preferred` are appended after the preferred ones (per the doc comment). `core` is always included.
- The root file must contain all three markers, or assembly throws.
- Rules are joined with a blank line between fragments. Sets from fragments with no sets are filtered out. The `actions` text is omitted if there are none.
- Error messages are prefixed `[authorization]`.
