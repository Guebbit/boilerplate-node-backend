---
source: tests/unit/scripts/contracts/authorization-bundle.test.ts
source_sha256: d97cda3aab0b8c334fd400a16eca91407c3ebea6fbeda3f27020390957ef386c
context_sha256: acb39eb2738a7f4989a21da11542287504e05ea7136e06e8d6914f75fb304afd
generated_at: 2026-12-14T14:06:03.506852+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/authorization-bundle.test.ts

## Purpose
Unit tests for `assembleAuthorizationKeys`, which splices per-module `authorization.yaml` fragments into a root authorization YAML file at marker comments. The tests cover verb (action) merging, ordering, deduplication, and the validation errors thrown on malformed input.

## Key elements
- `ROOT`: a root YAML fixture with the three markers `# %AUTHORIZATION_ACTIONS%`, `# %AUTHORIZATION_RULES%` and `# %AUTHORIZATION_SETS%`, plus a base `read` action.
- `CORE`: the kernel fragment. It has one `core` rule and no verbs of its own.
- `fragment(module, actions?)`: builds a module's `authorization.yaml` text, with an optional `actions:` block, one rule and one set.
- `assemble(modules, root?, preferred?)`: writes the root, kernel and module files into a temp dir. It then calls `assembleAuthorizationKeys({ rootFile, kernelFile, modulesRoot, preferred })` and returns the output.
- The scratch directory is created with `mkdtempSync` in `beforeEach` and removed in `afterEach`.

## Test cases
- **Splicing and order:** each fragment's verbs and their `#` reasons are inserted after the root's own verbs. Fragments follow the `preferred` order (`['beta', 'alpha']` in the test). No `%AUTHORIZATION` marker remains in the output.
- **Duplicate verbs:** a verb declared by two fragments with the same reason appears once. Different reasons throw an error that names both files.
- **Optional pieces:** a fragment with no `actions:` block assembles fine, and so does a root with no module verbs.
- **Missing marker:** a root without the actions marker throws `missing the # %AUTHORIZATION_ACTIONS% marker`.
- **Malformed `actions:` blocks** all throw. Each case below matches one of two error messages:
  - Matching `takes one \`- verb\` item per line`:
    - an inline trailing comment after a verb.
  - Matching `each reason a comment above its verb`:
    - an `actions:` block placed after `rules:` and `sets:`.
    - a verb declared twice in one fragment, even with different reasons.
    - a reason comment with no verb beneath it.

## Relationships
- It imports only `scripts/contracts/authorization-assembly.ts`, and that module is the code under test.
- The other graph neighbors (`asyncapi-section-fragments`, `authorization-roles-assembly`, `frontend-links-assembly`, `openapi-extensions`, `root-assembly`, `log-scrub`) are not imported or referenced here.

## Notes
- Tests use real temp files under `os.tmpdir()`, not mocks.
- Error assertions are regex or substring matches on messages. Changing the wording in `authorization-assembly.ts` will break them.
