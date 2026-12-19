---
source: tests/support/contract-data.ts
generated_at: 2026-12-19T06:32:11.366489+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/contract-data.ts

## Purpose
A Zod-v4-schema-driven payload generator for request bodies. `tests/contract/request-contract.test.ts` uses it to check that the API honours its own contract for *any* legal input. The hand-written module factories (a module's `tests/factories.ts`, e.g. `src/modules/notes/factories.ts`) cover specific scenarios, and deterministic tests should keep using those. This file is additive to them. It uses an in-repo schema walker and a hand-rolled PRNG instead of `zod-fixture`, `@anatine/zod-mock` or `@faker-js/faker`. The first two lag zod majors. Faker v10 is ESM-only and can't be loaded by the project's ts-jest CommonJS setup.

## Key elements
- `validPayload(schema)` is a public entry point that returns a payload satisfying the schema.
- `invalidPayloads(schema)` is a public entry point that returns payloads that each violate exactly one constraint. Both are described in the header comment, and their implementations are past the visible part of the file.
- `resolveContractDataSeed()` is exported. It returns `RANDOM_DATA_SEED` if that is a finite number, otherwise a fresh random value.
- `createRandom(seed)` is a Mulberry32 PRNG that returns floats in [0, 1).
- `ensureSeeded()` picks the seed once per process on first use. It prints `[contract-data] seed=… (rerun with RANDOM_DATA_SEED=… to reproduce)` with `console.log`.
- `randomInt`, `randomAlpha`, `randomHex` and `randomWords` are random-value helpers built on the shared PRNG.
- `ZodCheckDef` and `ZodDef` are minimal interfaces for the slice of zod v4's `_zod.def` that the generator reads.
- `defOf(schema)` reads `_zod.def` via `asStub`. `checksOf(def)` collects the checks. It also folds in a schema-level `pattern`, which is where `stringFormat('decimal', /re/)` keeps its regex.
- `isOptionalField(schema)` treats `optional` and `default` as omittable. `nullable` does not count.
- `unwrapField(schema)` recursively strips `optional`, `nullable` and `default` wrappers.
- `EMAIL_SHAPES` and `randomStringForFormat(format)` generate strings for the `email`, `url`, `datetime`, `date`, `uuid` and `guid` formats. Any other format falls back to random words.
- `satisfyPattern(value, checks)` swaps in a known-good sample when a regex check fails. It throws if `sampleForPattern` has no sample for that pattern.
- `clampStringLength(value, checks)` pads or cuts a string to the schema's length limits. Its body is past the visible part of the file.

## Relationships
- It imports `asStub` from `./stub` to read zod's internal definition object.
- It imports `sampleForPattern` from `./pattern-samples`. `satisfyPattern` uses it, and new patterns must be registered in `PATTERN_SAMPLES` there.
- `tests/contract/request-contract.test.ts` is the consumer of `validPayload` and `invalidPayloads`.
- `tests/unit/support/contract-data.test.ts` is the unit test for this file.
- `scripts/mutation/ci/cli.ts` is a graph neighbor. How it relates to this file isn't visible in the shown content.

## Notes
- The PRNG is seeded once per process and not per call. Repeated calls in one test file therefore draw different values that can still be reproduced from the seed.
- `RANDOM_DATA_SEED` deliberately shares its name with the paired frontend's fork of this file. The two sides use separate PRNG streams, so the same seed does not produce the same values. The shared name only means a seed quoted in a failure report has the same meaning in both repos.
- A `default` field counts as optional on purpose. Otherwise `invalidPayloads` would assert a 422 for a "missing required field" case that the API can't produce. `nullable` fields stay required.
- The generator refuses to emit a value it knows is illegal. A regex pattern with no registered sample throws an error instead of being ignored.
- Date and datetime values come from `new Date()`, so they are not driven by the seed.
