---
source: tests/unit/scripts/contracts/extends-map.test.ts
source_sha256: 01b44af41fc1cfdff1a356833c71447a4183b2e98f56ddf6abf463d2f9315c6e
context_sha256: 40928797b0951ec7c98009be283159ccce623ec967f1a6ed038f5173f5ea723d
generated_at: 2026-12-14T14:07:17.234703+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/extends-map.test.ts

## Purpose
Unit tests for `scripts/contracts/extends-map.ts`, the shared reader of a fragment's `x-extends` declaration used by both the OpenAPI and AsyncAPI bundlers. The tests pass plain values directly to check what is refused and which error message is produced.

## Key elements
- **`parseExtendsMap` suite**
  - Valid case: a map of non-empty string lists (e.g. `{ Kind: ['a', 'b'], Union: ['C'] }`) is returned unchanged.
  - Refusal cases, run through `it.each`, each checked against an error message regex:
    - A scalar, a list, or `null` fails with `x-extends must be a map`.
    - A non-list value, or a list containing non-strings, fails with `x-extends Kind must be a list of strings`.
    - An empty list fails with `x-extends Kind is an empty list`.
    - A repeated entry fails with `x-extends Kind names the same entry twice`.
- **`requireDeclared` suite**
  - Names that the fragment declares do not throw.
  - With `['A', 'B']` against `{ A: {} }`, it throws `frag: variant B is not declared`, so the first undeclared name is the one reported.

## Relationships
- Imports `parseExtendsMap` and `requireDeclared` from `scripts/contracts/extends-map.ts`, the only module under test.
- Both functions receive the label `'frag'` as the fragment name, which appears in the error messages (the `requireDeclared` message begins `frag:`).

## Notes
- The tests assert on message patterns with `toThrow(regex)`, so they depend on the wording of the errors, not just on the fact that something throws.
- The tests don't touch the bundlers themselves.
