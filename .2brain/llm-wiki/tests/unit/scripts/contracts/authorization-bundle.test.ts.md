---
source: tests/unit/scripts/contracts/authorization-bundle.test.ts
source_sha256: d97cda3aab0b8c334fd400a16eca91407c3ebea6fbeda3f27020390957ef386c
context_sha256: acb39eb2738a7f4989a21da11542287504e05ea7136e06e8d6914f75fb304afd
generated_at: 2026-12-14T09:20:39.071293+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/authorization-bundle.test.ts

## Purpose
Unit tests for `assembleAuthorizationKeys`, the contract-build step that splices per-module `authorization.yaml` fragments into a root authorization YAML file. The tests cover how verbs (actions) and their reasons are merged, and which malformed inputs are rejected.

## Key elements
- `ROOT`: a root YAML template with the three markers `# %AUTHORIZATION_ACTIONS%`, `# %AUTHORIZATION_RULES%` and `# %AUTHORIZATION_SETS%`, plus a base `actions: - read`.
- `CORE`: the kernel fragment text. It has one `core` rule and no verbs of its own.
- `fragment(module, actions?)`: builds a module's `authorization.yaml` text with an optional `actions:` block, one rule, and one set.
- `assemble(modules, root?, preferred?)`: creates a scratch tree in a temp directory. It writes `modules/<name>/authorization.yaml` for each module, plus a root file and a kernel file (written from `ROOT` and `CORE`). It then calls `assembleAuthorizationKeys({ rootFile, kernelFile, modulesRoot, preferred })` and returns the output.
- `beforeEach` / `afterEach`: create and remove a temp directory under `os.tmpdir()`, prefixed `authorization-bundle-`.

Test cases:
- **Splicing:** each fragment's verbs and their `#` reason comments are inserted after the root's own verbs, in `preferred` order. No `%AUTHORIZATION` markers remain in the output.
- **Deduplication:** a verb declared by two fragments with the same reason appears once.
- **Conflicting reasons:** the same verb with different reasons throws an error that names both files.
- **Optional blocks:** a fragment with no `actions:` block is accepted, and the output keeps the root's verbs and the fragment's rule.
- **Missing marker:** a root file without the actions marker throws.
- **Malformed `actions:` blocks** throw in these cases:
  - an inline `# reason` trailing a verb;
  - an `actions:` block placed after `rules:`/`sets:`;
  - a verb declared twice in one fragment, even with different reasons;
  - a reason comment with no verb under it.

## Relationships
- It imports only `assembleAuthorizationKeys` from `scripts/contracts/authorization-assembly.ts` and exercises it against real files on disk. There are no mocks.
- The other graph neighbors are not imported or referenced here. They are `asyncapi-section-fragments`, `authorization-roles-assembly`, `frontend-links-assembly`, `openapi-extensions`, `root-assembly`, and `src/infrastructure/adapters/log-scrub.ts`.

## Notes
- Error messages are matched with regexes or substrings, such as `takes one \`- verb\` item per line` and `each reason a comment above its verb`. Changing that wording in the assembler will break these tests.
- Only the `preferred` argument controls section order. Without it, the order of fragments is not asserted.
