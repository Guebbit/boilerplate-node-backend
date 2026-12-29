---
source: tests/support/spec-arbitraries.ts
source_sha256: 8766cdf94d7ded5e2243df76930dc00aa6b5776c09c72538195eb5bff3af2694
context_sha256: 59b5b2de8b62ff06b091b5e0a1f7ca862619add5575b573d529575f7515a7bea
generated_at: 2026-12-29T06:46:06.688975+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/spec-arbitraries.ts

## Purpose
Converts a JSON Schema node from `openapi.yaml` into a `fast-check` arbitrary for the fuzz suite. The generated values are spec-valid but hostile, and they are weighted toward the spec's edges. Examples are empty strings, values exactly at `maximum`, emoji or right-to-left marks, and very long strings. The goal is to find 5xx or undocumented responses from well-formed requests. Garbage input is not generated, because the generated Zod validators already answer it with 422.

## Key elements
- `arbitraryFor(schema, ids = [])` is the exported entry point. It returns `fc.constant(undefined)` for a missing schema. For a nullable schema it mixes in `null` at weight 1 against 4 for the value, or returns only `null` when the type is a bare `'null'`.
- `nonNullArbitraryFor` and `valueArbitraryFor` handle the non-null half. `enum` is checked first, then the first non-null `type` selects `string`, `integer`/`number`, `boolean`, `array` or `object`. An unknown `type` yields `OMITTED` unless the node has `properties`.
- `stringArbitrary` handles `enum`, contract `Id`, `email`, `date-time` and `uri`/`uri-reference`, then `pattern`. Otherwise it falls back to a 3:1 mix of a filtered `HOSTILE_STRINGS` list and a random string. The list is filtered to the `minLength`/`maxLength` window.
- `patternArbitrary` uses `fc.stringMatching` for ordinary patterns. For patterns with lookaround, `stringMatching` throws, so it uses a registered sample from `pattern-samples.ts`. If there is no sample, the field is omitted.
- `idArbitrary(ids)` draws a real seeded id with weight 3 and a fresh 24-hex id with weight 1. It draws only fresh ids when `ids` is empty.
- `numberArbitrary` mixes boundary values (min, max, 0, 1, plus 0.1 and 99.99 for non-integers) with uniform draws. Boundaries are filtered to stay in range and respect `exclusiveMinimum`. Defaults are ±1,000,000, and doubles exclude NaN and infinities.
- The `array` case honours `minItems`, `maxItems` (capped at 4) and `uniqueItems`.
- `objectArbitrary` honours `required`, so optional keys may be omitted. A map with only `additionalProperties` becomes a dictionary with two-letter lowercase keys and at most 3 keys. An object with no properties becomes `{}`.
- `typeNames` returns a node's type names other than `'null'`.
- `HOSTILE_STRINGS` is the hand-picked list of edge-case strings. It includes SQL and script injection text, path traversal, NUL bytes, emoji and an RTL override.

## Relationships
- Imports `sampleForPattern` and `usesLookaround` from `pattern-samples.ts` to handle patterns that `fast-check` cannot generate.
- Imports `isContractId` from `spec-ids.ts` to recognise contract `Id` schemas.
- Imports `isNullable` and the `QueryParameter` and `SchemaNode` types from `spec-walk.ts`. The comments name `spec-walk.ts`'s `ungeneratablePatterns()` and its keyword tripwire as the checks that catch omitted patterns and unhandled keywords. `tests/unit/support/spec-walk.test.ts` tests that module.
- `tests/fuzz/endpoints.fuzz.test.ts` and `tests/fuzz/negative.fuzz.test.ts` appear to be the fuzz suites that use this file. The visible portion does not show how they use it.
- `tests/integration/malformed-ids.test.ts` owns malformed ids. This file deliberately generates only well-formed ones.

## Notes
- Spec-validity is the central constraint. Every keyword that is honoured (`pattern`, `minItems`, `exclusiveMinimum`, `minLength`/`maxLength`) is honoured so that requests are not rejected with 422 at the edge.
- Fields that cannot be generated safely are omitted instead of filled with junk. This keeps the request valid and stops the suite from passing while only testing the validator.
- Contract `Id` fields get 24-hex ids even though the contract treats `Id` as storage-neutral, because the backend accepts only 24-hex.
- `NULL` and `typeNames` are `const` arrow functions declared after `arbitraryFor` in the file. They are only used at call time, so this works.
- Array lengths are capped at 4 and fresh-string lengths at 300, so large inputs come only from the hostile list and from `maxLength`-bounded draws.
