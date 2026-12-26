---
source: tests/support/contract-data.ts
source_sha256: 98ab20f9d19cfeca77f10c738218270b2b13ecc748643ee0ead7942a948a38cc
context_sha256: a69913d746b086fd661771128b47c2233c4f403f63d42afa4d859f566a05af69
generated_at: 2026-12-24T23:38:35.185316+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/contract-data.ts

## Purpose
A Zod v4 schema-driven payload generator for request bodies. It lets `tests/contract/request-contract.test.ts` check that the API honours its own contract for *any* legal input. The hand-written module factories (a module's `tests/factories.ts`, e.g. `src/modules/notes/factories.ts`) answer a different question: whether one specific scenario behaves correctly. This file adds to those factories and doesn't replace them. Deterministic tests should keep using the factories.

## Key elements
- **`validPayload(schema)`**: documented entry point that returns a payload satisfying the schema.
- **`invalidPayloads(schema)`**: documented entry point that returns payloads that each violate exactly one constraint.
- **`resolveContractDataSeed()`** (exported): returns `RANDOM_DATA_SEED` if it is a finite number, otherwise a fresh random value.
- **`createRandom(seed)`**: Mulberry32 PRNG returning floats in [0, 1).
- **`ensureSeeded()`**: seeds the shared PRNG once per process on first use. It logs `[contract-data] seed=… (rerun with RANDOM_DATA_SEED=… to reproduce)` with `console.log`.
- **Random helpers**: `randomInt`, `randomAlpha`, `randomHex` and `randomWords` (3–6 words of 3–8 letters).
- **`ZodCheckDef` / `ZodDef`**: minimal typings for the parts of Zod v4's `_zod.def` that the generator reads.
- **`defOf(schema)`**: the single place that reads `_zod.def`, using `asStub`.
- **`checksOf(def)`**: unwraps a schema's checks. A schema-level `pattern`, such as from `stringFormat('decimal', /re/)`, is folded in as a `string_format` check.
- **`isOptionalField(schema)`**: true for `optional` and `default` types, but not `nullable`.
- **`unwrapField(schema)`**: recursively strips `optional`, `nullable` and `default` wrappers.
- **`EMAIL_SHAPES` / `randomStringForFormat(format)`**: produce strings for the formats `email`, `url`, `datetime`, `date`, `uuid` and `guid`, and fall back to random words. Email shapes include a plus-tag, an 8+ character TLD and a subdomain.
- **`satisfyPattern(value, checks)`**: replaces a value that fails a regex check with a sample from `sampleForPattern`. It throws if no sample is registered.
- **`clampStringLength(value, checks)`**: pads with `x` to the minimum length or cuts to the maximum. The visible source ends partway through this function.
- `buildValue` is referenced in a comment as the switch on `def.type`. Its implementation is outside the visible portion.

## Relationships
- **`tests/contract/request-contract.test.ts`**: the consumer, which drives the generator with request schemas.
- **`./stub`**: provides `asStub`, used to reach `_zod.def` in a typed way.
- **`./pattern-samples`**: provides `sampleForPattern`, which looks samples up by regex `source`. A missing entry makes `satisfyPattern` throw and points the developer to `PATTERN_SAMPLES`.
- **`tests/unit/support/contract-data.test.ts`**: the unit test for this file.
- **`scripts/mutation/ci/cli.ts`**: listed as a graph neighbor. The visible code doesn't show how it interacts with this file.

## Notes
- **No libraries.** `zod-fixture` and `@anatine/zod-mock` lag zod majors, and `@faker-js/faker@10` is ESM-only and fails under this project's ts-jest CommonJS setup. The hand-rolled walker and PRNG avoid both problems.
- **Seeding.** The PRNG is seeded once per process and not per call. Repeated calls in one file therefore give different but reproducible values. Set `RANDOM_DATA_SEED` to replay a failing run.
- **Shared seed name.** The paired frontend reads the same `RANDOM_DATA_SEED` name. Its copy of this file is a declared fork pointed at the frontend's own Zod schemas and isn't kept in step. The two sides have separate PRNG streams, so the same seed gives different values. The shared name only means a quoted seed refers to the same thing in both repos.
- **`default` fields are optional.** Treating them as required would make `invalidPayloads()` assert a 422 the API can't return. `nullable` fields remain required.
- **Fail loudly on patterns.** Generation throws when a pattern has no known sample, so a generator gap can't show up as an apparent endpoint bug.
