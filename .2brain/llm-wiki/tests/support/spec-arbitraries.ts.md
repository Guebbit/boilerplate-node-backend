---
source: tests/support/spec-arbitraries.ts
source_sha256: 8766cdf94d7ded5e2243df76930dc00aa6b5776c09c72538195eb5bff3af2694
context_sha256: fcb874eba57cf1307979afbd2526d3aa8da04b14094c3de27cae8a22213b40f4
generated_at: 2026-12-14T13:32:37.856582+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/spec-arbitraries.ts

## Purpose
Converts a JSON Schema node from `openapi.yaml` into a `fast-check` arbitrary. Generated values are meant to be spec-valid but hostile. They are valid so that a 422 from the Zod validator can't hide a real 5xx or undocumented response. They are hostile because they are weighted toward the spec's edges, such as empty strings, values exactly at `maximum`, emoji, RTL marks and very long strings.

## Key elements
- `arbitraryFor(schema, ids = [])` is the only export visible in the shown portion. It builds an arbitrary for one schema node.
  - An absent schema, or an unknown or absent `type`, yields `fc.constant(undefined)` (`OMITTED`). The field then contributes nothing to the payload, so the request stays valid.
  - Nullable schemas (via `isNullable`) draw `null` on purpose. The weighting is 4:1 value to `null`, or always `null` for a bare `'null'` type.
- `nonNullArbitraryFor` and `valueArbitraryFor` handle `enum` first, then dispatch on the first non-null `type`: string, integer/number, boolean, array or object.
- `stringArbitrary` handles these cases:
  - `enum` values.
  - Contract `Id` fields, which go through `idArbitrary`.
  - Formats `email`, `date-time` (1970-01-02 to 2100-01-01) and `uri`/`uri-reference`.
  - `pattern`, via `patternArbitrary`.
  - Otherwise, a 3:1 mix of the `HOSTILE_STRINGS` entries that fit `minLength`/`maxLength` and a random `fc.string`.
- `HOSTILE_STRINGS` is a hand-picked list of legal but troublesome text. It includes the empty string, whitespace, SQL and script snippets, path traversal, NUL, emoji, an RTL override, a 1000-character string and ReDoS-style patterns.
- `patternArbitrary` uses `fc.stringMatching` when the pattern has no lookaround. For lookaround patterns, which `stringMatching` can't handle, it uses a registered sample from `pattern-samples.ts`. With no sample it omits the field.
- `idArbitrary(ids)` draws a real seeded id 3 times out of 4 and a fresh well-formed 24-hex id 1 time out of 4. With no ids it draws only fresh ones.
- `numberArbitrary` mixes boundary values (min, max, 0, 1, plus 0.1 and 99.99 for non-integers) with uniform draws. Boundaries are filtered to stay inside the range, and `exclusiveMinimum` is respected.
- Arrays honour `minItems`, `maxItems` (capped at 4) and `uniqueItems`.
- `objectArbitrary` honours `required`, leaving optional keys genuinely optional. A schema with no declared properties but an object `additionalProperties` becomes a dictionary of two-letter locale-style keys, with at most 3 keys.

## Relationships
- `pattern-samples.ts`: supplies `usesLookaround` and `sampleForPattern` for patterns `fast-check` can't generate.
- `spec-ids.ts`: supplies `isContractId`, which routes contract `Id` fields to `idArbitrary`.
- `spec-walk.ts`: supplies the `SchemaNode` and `QueryParameter` types and `isNullable`. Its `ungeneratablePatterns()` is the red test for patterns with no sample. Its keyword tripwire is what exposed `minItems` being unhandled. `tests/unit/support/spec-walk.test.ts` tests that module.
- `tests/fuzz/endpoints.fuzz.test.ts` and `tests/fuzz/negative.fuzz.test.ts` are fuzz suites in the same neighborhood. The shown code doesn't say how they call this file.
- `tests/integration/malformed-ids.test.ts` owns malformed-id coverage. This file deliberately generates only well-formed ids so it doesn't duplicate that job.
- `src/modules/audit-logs/tests/integration/repository.test.ts` is a graph neighbor. The shown code doesn't reveal how it uses this file.

## Notes
- Values are never intentionally spec-invalid. A boundary outside the range, such as `0` when `minimum` is 1, is filtered out.
- A schema field the generator can't fill is omitted rather than filled with junk. A missing sample for a lookaround pattern therefore weakens coverage silently, apart from the `ungeneratablePatterns()` test.
- The backend accepts only 24-hex ids, which is why `idArbitrary` doesn't generate free-form strings.
- `NULL` and `typeNames` are `const`s defined after `arbitraryFor` in the file. They are only used at call time.
- `QueryParameter` is imported, and its use falls in the part of the file not shown here.
