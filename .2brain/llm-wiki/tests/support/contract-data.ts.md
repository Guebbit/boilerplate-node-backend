---
source: tests/support/contract-data.ts
generated_at: 2026-12-14T13:24:36.404070+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/contract-data.ts

## Purpose
A Zod-schema-driven random payload generator for request bodies. `tests/contract/request-contract.test.ts` uses it to check that the API honours its own contract for *any* legal input. It is additive: deterministic tests should keep using the hand-written module factories (a module's `tests/factories.ts`, e.g. `src/modules/notes/factories.ts`). It walks Zod v4's `_zod.def` introspection surface in-repo and uses a hand-rolled seeded PRNG. The reasons given are that `zod-fixture` and `@anatine/zod-mock` lag zod majors, and that `@faker-js/faker@10` is ESM-only and can't be loaded by the project's ts-jest CommonJS setup.

## Key elements
- `validPayload(schema)`: documented entry point that returns a payload satisfying the schema.
- `invalidPayloads(schema)`: documented entry point that returns payloads that each violate exactly one constraint.
- `resolveContractDataSeed()`: exported. Returns `RANDOM_DATA_SEED` if it is a finite number, otherwise a fresh random value.
- `createRandom(seed)`: Mulberry32 PRNG that yields floats in [0, 1).
- `ensureSeeded()`: seeds once per process on first use and logs `[contract-data] seed=... (rerun with RANDOM_DATA_SEED=... to reproduce)` with `console.log`.
- Random helpers: `randomInt`, `randomAlpha`, `randomHex`, `randomWords`. `randomWords` makes 3–6 words of 3–8 letters.
- `ZodCheckDef` / `ZodDef`: minimal typings for the slice of Zod v4 definitions the generator reads.
- `defOf`: the single place that reaches `_zod.def`, via `asStub`.
- `checksOf`: collects checks. It also includes a schema-level `pattern`, which custom string formats such as `stringFormat('decimal', /re/)` keep outside `checks`.
- `isOptionalField`: true for `optional` and `default` types. It is false for `nullable`.
- `unwrapField`: recursively unwraps optional, nullable and default wrappers.
- `EMAIL_SHAPES` and `randomStringForFormat`: produce strings for `email` (plus-tag, long TLD and subdomain variants), `url`, `datetime`, `date`, `uuid`/`guid` (v4-shaped), and otherwise plain words.
- `satisfyPattern`: replaces a value with a known sample when it fails a regex check. It throws if no sample exists.
- `clampStringLength`: pads with `x` to the minimum length or cuts to the maximum.
- The remainder of the file, including `buildValue` (referenced in comments as the switch on `def.type`), is not covered here.

## Relationships
- `tests/contract/request-contract.test.ts` is the consumer that drives the generator.
- `tests/support/stub.ts` supplies `asStub`, used by `defOf` to reach Zod's internal definition.
- `tests/support/pattern-samples.ts` supplies `sampleForPattern`, which `satisfyPattern` calls with each regex's source text. Missing entries must be added to `PATTERN_SAMPLES` there.
- `tests/unit/support/contract-data.test.ts` is the unit test for this file.
- `scripts/mutation/ci/cli.ts` is a graph neighbor. Its interaction isn't visible in the shown content.

## Notes
- The PRNG is seeded once per process and not per call. Repeated calls in one test file therefore give different values that are still reproducible from the printed seed.
- `RANDOM_DATA_SEED` is deliberately the same name the paired frontend uses. The frontend's own `contract-data.ts` (under its `tests/support/unit/`) is a declared fork that is not kept in step. Each side has its own PRNG stream, so one seed does not give identical values. The shared name only means a seed quoted in a failure report is understood the same way in both repos.
- `default` fields count as optional. Treating them as required would make `invalidPayloads()` assert a 422 the API can't give. `nullable` fields still count as required.
- `satisfyPattern` refuses to emit a value that breaks a declared pattern. This avoids a 422 that would look like an endpoint bug when the real cause is a generator gap.
- The `console.log` bypasses the logger on purpose, so the seed still shows up where the logger is mocked.
