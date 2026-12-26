---
source: tests/support/contract-data.ts
source_sha256: 98ab20f9d19cfeca77f10c738218270b2b13ecc748643ee0ead7942a948a38cc
context_sha256: a69913d746b086fd661771128b47c2233c4f403f63d42afa4d859f566a05af69
generated_at: 2026-12-25T00:51:15.741137+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/contract-data.ts

## Purpose
A zod v4 schema-driven payload generator for request bodies. It lets `tests/contract/request-contract.test.ts` check that the API honours its own contract for *any* legal input. The hand-written module factories (e.g. `src/modules/notes/factories.ts`) check specific scenarios, and deterministic tests should keep using those. This file adds to them and doesn't replace them. It walks zod schemas itself and uses its own seeded PRNG. The header gives the reasons: the zod-mock libraries lag zod majors, and `@faker-js/faker@10` is ESM-only, which the project's ts-jest CommonJS setup can't load.

## Key elements
- `validPayload(schema)` and `invalidPayloads(schema)` are the two documented entry points. The first returns a payload that satisfies the schema. The second returns payloads that each violate exactly one constraint. Their implementations are past the visible part of the file.
- `resolveContractDataSeed()` is exported. It returns `RANDOM_DATA_SEED` when that is a finite number, and a fresh random value otherwise.
- `createRandom(seed)` is a Mulberry32 PRNG that returns floats in [0, 1).
- `ensureSeeded()` picks the seed once per process on first use. It prints `[contract-data] seed=… (rerun with RANDOM_DATA_SEED=… to reproduce)` with `console.log`.
- `randomInt`, `randomAlpha`, `randomHex` and `randomWords` are the random-value helpers built on the shared PRNG.
- `ZodCheckDef` and `ZodDef` are minimal typings of the parts of zod v4's `_zod.def` that the generator reads. These are the type, shape, element, innerType, valueType, format, pattern, checks, entries, values and options fields.
- `defOf(schema)` is the single place that reaches into `_zod.def`. It does this through `asStub`.
- `checksOf(def)` unwraps the checks. It also folds in a schema-level `pattern`, which is where `stringFormat('decimal', /re/)` keeps its regex.
- `isOptionalField(schema)` returns true for `optional` and for `default`. It returns false for `nullable`.
- `unwrapField(schema)` recursively strips `optional`, `nullable` and `default` wrappers.
- `EMAIL_SHAPES` and `randomStringForFormat(format)` generate strings for `email`, `url`, `datetime`, `date` and `uuid`/`guid`. Any other format gets random words.
- `satisfyPattern(value, checks)` swaps in a known sample when a regex check fails. It throws if `sampleForPattern` has no entry for the pattern.
- `clampStringLength` pads with `x` up to the minimum length, or cuts to the maximum. Its body is not visible.

## Relationships
- `tests/contract/request-contract.test.ts` is the consumer, and it calls the generator functions.
- `tests/support/pattern-samples.ts` supplies `sampleForPattern`. `satisfyPattern` uses it to get a legal value for a regex constraint. A missing entry makes the generator throw an error telling you to add one to `PATTERN_SAMPLES`.
- `tests/support/stub.ts` supplies `asStub`. It is used to cast a schema to the shape that exposes `_zod.def`.
- `tests/unit/support/contract-data.test.ts` is the unit test for this file.
- `scripts/mutation/ci/cli.ts` is listed as a graph neighbor. Its interaction isn't visible in the shown content.

## Notes
- **Seeding:** the PRNG is seeded once per process and never reseeded per call. Repeated calls in one test file therefore give different values, and a given seed reproduces them. Rerun with `RANDOM_DATA_SEED=<n>`.
- **Shared seed name:** `RANDOM_DATA_SEED` is deliberately the same name the paired frontend uses. The frontend's copy of this file is a declared fork that isn't kept in step. The two sides draw from separate PRNG streams, so one seed does not give the same values on both. The shared name only means a seed quoted in a failure report reads the same way in both repos.
- **`default` counts as optional.** If it didn't, `invalidPayloads()` would emit a "missing required field" case expecting a 422 that the API can't return. `nullable` fields still have to be present.
- **Fails loudly on unknown patterns.** The generator refuses to emit a value that breaks a declared `pattern`. A 422 from such a value would look like an endpoint bug when it was really a gap in the generator.
- **Time-based formats.** The `datetime` and `date` values use the current time, so they are not seed-reproducible.
