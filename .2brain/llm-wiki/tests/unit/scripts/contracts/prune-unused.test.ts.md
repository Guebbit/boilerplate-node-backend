---
source: tests/unit/scripts/contracts/prune-unused.test.ts
source_sha256: 2abb1dbb75cdf5bd41428b7b0a0968d27a50f698ec004bb211e1c719a6659354
context_sha256: 36579bcbaeb2f03562ffade2fce5ccfcaf746841ef0b7d4557f747dfc96ec513
generated_at: 2026-12-14T14:09:03.205681+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/prune-unused.test.ts

## Purpose
Unit tests for the `pruneUnused` step of the contracts script pipeline. They check that, given an OpenAPI bundle, components, security schemes, tags, and tag groups that nothing references are removed, and that everything reachable from the paths is kept.

## Key elements
- `BUNDLE`: an inline OpenAPI 3.1 YAML fixture. It has one used path (`GET /things`) that reaches `Page` and `Thing`, which in turn reaches `Part`. It also has orphans of every kind:
  - Components: parameter `Gone`, response `Orphan`, schema `Unused`, and schema `Lonely`, which is referenced only by itself being unreferenced (it points at `Part`).
  - Security schemes: the unused `apiKeyAuth`.
  - Tags: the unused `Orphan`.
  - Tag groups: the `Emptied` group, which holds only the orphan tag.
- `pruned()`: parses `BUNDLE` with `parseOpenApi`, runs `pruneUnused` on the document, and returns `tags`, `x-tagGroups` (as `groups`), and `components` (defaulting to `{}`).
- `describe('pruneUnused')` cases:
  - Schemas and parameters reachable from a path, directly or through another component, are kept (`Part`, `Thing`, `Page`).
  - `Lonely` is dropped even though it references a kept schema.
  - An unused kind and an unused response end up as `{}`.
  - Only `bearerAuth`, which an operation's `security` names, survives among the security schemes.
  - The unused `Orphan` tag is removed from `tags`.
  - A pruned tag is removed from its tag group, and a group left with no tags (`Emptied`) is removed, giving `[{ name: 'Kept', tags: ['Used'] }]`.

## Relationships
- `scripts/contracts/openapi-document.ts`: supplies `parseOpenApi`, which turns the YAML fixture into the document object.
- `scripts/contracts/prune-unused.ts`: supplies `pruneUnused`, the unit under test. It is called for its side effect, since the tests read the same document afterward.

## Notes
- `pruneUnused` mutates the document in place; it is not used for a return value.
- The top-level `security: []` is empty, so a scheme is kept only because an operation names it.
- The tests assume `describe`, `it`, and `expect` are provided as globals; the file does not import them.
