---
source: tests/unit/scripts/contracts/prune-unused.test.ts
source_sha256: 2abb1dbb75cdf5bd41428b7b0a0968d27a50f698ec004bb211e1c719a6659354
context_sha256: 36579bcbaeb2f03562ffade2fce5ccfcaf746841ef0b7d4557f747dfc96ec513
generated_at: 2026-12-14T09:23:32.183517+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/prune-unused.test.ts

## Purpose
Unit tests for the `pruneUnused` step of the contracts script pipeline. They check that, after pruning, an OpenAPI bundle keeps only the components, security schemes, tags and tag groups that its paths actually reach.

## Key elements
- `BUNDLE`: an inline OpenAPI 3.1 YAML fixture.
  - It has a used chain: `/things` GET → `Page` parameter and `Thing` schema → `Part` schema.
  - It has orphans of every kind: `Gone` parameter, `Orphan` response, `Lonely` schema (which only references `Part`), `Unused` schema, and an `apiKeyAuth` scheme.
  - It has an unused `Orphan` tag, referenced from two `x-tagGroups`.
- `pruned()`: parses `BUNDLE` with `parseOpenApi`, runs `pruneUnused` on the document, and returns `{ tags, groups, components }`. `groups` is `x-tagGroups`, and `components` falls back to `{}`.
- `describe('pruneUnused')` cases:
  - Schemas that are reached directly or through another component are kept (`Part`, `Thing`), as is the `Page` parameter.
  - `Lonely`, which only an unreferenced component points at, is dropped.
  - A kind with nothing used (`responses`) becomes `{}` rather than being removed.
  - `bearerAuth`, which an operation's `security` names, is kept. `apiKeyAuth`, which nothing names, is dropped.
  - Tags are reduced to `[{ name: 'Used' }]`.
  - Group `Kept` keeps only the `Used` tag. Group `Emptied`, left with no tags, is removed.

## Relationships
- `scripts/contracts/openapi-document.ts`: supplies `parseOpenApi`, which turns the YAML fixture into the document object.
- `scripts/contracts/prune-unused.ts`: supplies `pruneUnused`, the function under test. It is called on the parsed document, and the tests read its effect from the mutated document.

## Notes
- The tests rely on `pruneUnused` mutating the document in place, since its return value is ignored.
- Each test calls `pruned()`, so each gets a freshly parsed document.
- The assertions read the document through a loose shape rather than the full OpenAPI types.
- The security-scheme test also covers the top-level `security: []`: only the operation-level requirement keeps `bearerAuth`.
