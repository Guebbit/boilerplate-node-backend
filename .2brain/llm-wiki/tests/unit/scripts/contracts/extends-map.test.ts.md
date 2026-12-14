---
source: tests/unit/scripts/contracts/extends-map.test.ts
source_sha256: 01b44af41fc1cfdff1a356833c71447a4183b2e98f56ddf6abf463d2f9315c6e
context_sha256: 40928797b0951ec7c98009be283159ccce623ec967f1a6ed038f5173f5ea723d
generated_at: 2026-12-14T09:21:48.379830+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/extends-map.test.ts

## Purpose
Unit tests for `scripts/contracts/extends-map.ts`, the shared reader of a fragment's `x-extends` that both the OpenAPI and AsyncAPI bundlers use. The tests call the functions with plain values and assert on what is refused and on the error message.

## Key elements
- `describe('parseExtendsMap')`
  - A valid map of non-empty string lists is returned unchanged, for example `{ Kind: ['a', 'b'], Union: ['C'] }`.
  - A table-driven `it.each` checks that invalid input throws with a specific message:
    - a scalar, a list, or `null` throws `x-extends must be a map`
    - a non-list value, or a list of non-strings, throws `x-extends Kind must be a list of strings`
    - an empty list throws `x-extends Kind is an empty list`
    - a repeated entry throws `x-extends Kind names the same entry twice`
- `describe('requireDeclared')`
  - Names that the fragment declares do not throw.
  - With `['A', 'B']` against `{ A: {} }`, it throws `frag: variant B is not declared`, so the first undeclared name is the one reported.

## Relationships
- Imports `parseExtendsMap` and `requireDeclared` from `scripts/contracts/extends-map.ts`, the only module under test.
- Both functions receive `'frag'` as the fragment label. The tests expect the `requireDeclared` message to start with that label.

## Notes
- The error assertions are regexes, so they match message substrings rather than exact text.
- Nothing is mocked. The tests do not touch the bundlers themselves.
