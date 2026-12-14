---
source: tests/support/spec-arbitraries.ts
source_sha256: 8766cdf94d7ded5e2243df76930dc00aa6b5776c09c72538195eb5bff3af2694
context_sha256: d4a8f69d1dd9be580792e1c02b0917e12016b3fbd65c7eb3aae4e8ce7cf427f0
generated_at: 2026-12-14T08:52:10.069524+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/spec-arbitraries.ts

## Purpose
Converts a JSON Schema node from `openapi.yaml` into a `fast-check` arbitrary for the fuzz suites. Generated values are meant to be spec-valid but hostile. They are valid so that rejections by the Zod validator (422) do not mask real 5xx or undocumented responses. They are hostile because they are weighted towards the spec's edges: empty strings, values at `minimum`/`maximum`, emoji, RTL marks, long strings.

## Key elements
- `arbitraryFor(schema, ids = [])` is the exported entry point.
  - Returns `fc.constant(undefined)` for a missing schema or an unknown or absent `type`, so the field is omitted and the request stays valid.
  - If `isNullable(schema)` is true, it draws `null` with weight 1 against 4 for the value. A bare `'null'` type always yields `null`.
- `HOSTILE_STRINGS` is a hand-picked list: SQL and script injection, path traversal, `%00`/`\0`, emoji, an RTL override, a 1000-character string, and ReDoS-style patterns. These are weighted 3:1 against random `fc.string` values.
- `stringArbitrary` handles these cases:
  - `enum`.
  - Contract `Id` fields, via `isContractId`.
  - Formats `email`, `date-time` (1970-01-02 to 2100-01-01, as ISO strings) and `uri`/`uri-reference`.
  - `pattern`.
  - Otherwise, `minLength`/`maxLength`, filtering the hostile list to entries within the length bounds.
- `patternArbitrary` uses `fc.stringMatching` when the pattern has no lookaround. For lookaround it uses a registered sample from `pattern-samples.ts`, or omits the field if there is none.
- `idArbitrary(ids)` draws a real seeded id with weight 3 and a fresh 24-hex id with weight 1. With no real ids it draws only fresh ones.
- `numberArbitrary` mixes boundary values with uniform draws.
  - Boundaries are `min`, `max`, `0`, `1`, plus `0.1` and `99.99` for non-integers.
  - Boundaries are filtered to stay in range, respecting `exclusiveMinimum`.
  - Defaults are ±1,000,000.
  - Doubles use `noNaN` and no infinities.
- `valueArbitraryFor` dispatches on type:
  - Booleans use `fc.boolean()`.
  - Arrays honour `minItems`, `uniqueItems` and `maxItems`, capped at 4 items.
  - Objects go to `objectArbitrary`.
  - An untyped node with `properties` is treated as an object.
- `objectArbitrary` honours `required`, so optional properties may be absent. A property-less schema with `additionalProperties: {schema}` becomes a dictionary of two-letter keys with at most 3 keys. An object with no properties yields `{}`.
- Helpers: `typeNames` (type names other than `'null'`), `nonNullArbitraryFor`, and the `OMITTED` and `NULL` constants.

## Relationships
- `pattern-samples.ts` supplies `sampleForPattern` and `usesLookaround`. They are used to handle patterns that `fast-check` cannot generate.
- `spec-ids.ts` supplies `isContractId`, which recognises contract `Id` schemas.
- `spec-walk.ts` supplies the `SchemaNode`, `QueryParameter` and `isNullable` exports. Its `ungeneratablePatterns()` is the test that flags patterns left omitted. Its keyword tripwire is what caught `minItems` being unhandled.
- The fuzz tests (`tests/fuzz/endpoints.fuzz.test.ts`, `negative.fuzz.test.ts`) are the consumers of these arbitraries, as far as the visible code shows. `tests/unit/support/spec-walk.test.ts` is a neighbour tied to the walk helpers.
- `tests/integration/malformed-ids.test.ts` owns malformed-id coverage. That is why `idArbitrary` only emits well-formed 24-hex ids.
- `src/modules/notes/services/crud.ts` is a graph neighbor, but the visible code has no direct interaction with it.

## Notes
- The generator deliberately never produces spec-invalid values (for example `0` when `minimum: 1`, or the excluded bound for `exclusiveMinimum`). Doing so would only re-test the validator.
- The contract `Id` is storage-neutral, but the backend accepts only 24-hex ids. Free-form ids would be rejected with a 422 at the edge.
- `NULL` and `typeNames` are `const` arrow functions defined after `arbitraryFor` in the file. They are only used at call time, so this is safe as long as nothing calls `arbitraryFor` during module initialisation.
- `QueryParameter` is imported in the visible portion but not used there.
