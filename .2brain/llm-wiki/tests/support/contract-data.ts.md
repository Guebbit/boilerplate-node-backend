---
source: tests/support/contract-data.ts
generated_at: 2026-12-14T08:46:21.994026+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/contract-data.ts

## Purpose
A Zod-schema-driven payload generator for request bodies. `tests/contract/request-contract.test.ts` uses it to check that the API honours its own contract for *any* legal input, rather than for one specific scenario. It is additive: deterministic tests should keep using the hand-written per-module factories (e.g. `src/modules/notes/factories.ts`). It walks Zod v4's `_zod.def` introspection surface with an in-repo walker and a hand-rolled seeded PRNG. The reasons given for this are that the available zod-mock libraries lag zod majors, and that `@faker-js/faker@10` is ESM-only and can't be loaded by this project's ts-jest CommonJS setup.

## Key elements
- `validPayload(schema)` – the documented entry point that returns a payload satisfying the schema.
- `invalidPayloads(schema)` – the documented entry point that returns payloads that each violate exactly one constraint. Both entry points are described in the header, but their definitions fall outside the visible part of the file.
- `resolveContractDataSeed()` – exported. It returns `RANDOM_DATA_SEED` if that is a finite number, otherwise a fresh random integer below 1e9.
- `createRandom(seed)` – a Mulberry32 PRNG that returns floats in [0, 1). It is not cryptographic.
- `ensureSeeded()` – on first use it picks the seed, replaces the shared PRNG and prints `[contract-data] seed=… (rerun with RANDOM_DATA_SEED=… to reproduce)` via `console.log`.
- Random helpers: `randomInt`, `randomAlpha`, `randomHex` and `randomWords` (3–6 words of 3–8 letters).
- Zod v4 introspection:
  - `ZodDef` and `ZodCheckDef` – typed slices of Zod's definitions.
  - `defOf` – the single place that reaches `_zod.def`.
  - `checksOf` – unwraps checks and also folds in a schema-level `pattern`.
  - `isOptionalField` – true for `optional` and `default`, but not `nullable`.
  - `unwrapField` – recursively strips optional, nullable and default wrappers.
- `randomStringForFormat(format)` – generates strings for the `email`, `url`, `datetime`, `date`, `uuid`/`guid` formats. Anything else gets plain words. Emails rotate through `EMAIL_SHAPES`: a plus-tag, an 8+ character TLD and a subdomain.
- `satisfyPattern(value, checks)` – replaces the value with a known sample when it fails a regex check. It throws if no sample exists.
- `clampStringLength` – pads with `x` to the minimum length or cuts to the maximum.

## Relationships
- `tests/support/stub.ts` – supplies `asStub`, which `defOf` uses to cast a `ZodType` to its internal `_zod.def` shape.
- `tests/support/pattern-samples.ts` – supplies `sampleForPattern`. `satisfyPattern` looks up known-good values there, and the error message tells you to add missing patterns to `PATTERN_SAMPLES`.
- `tests/contract/request-contract.test.ts` – the consumer that drives the generator against request schemas.
- `tests/unit/support/contract-data.test.ts` – the unit tests for this file.
- `scripts/mutation/ci/cli.ts` – a graph neighbour, but nothing visible in this file's content shows how the two interact.

## Notes
- The PRNG is seeded once per process and not reseeded per call. Repeated calls in a test file therefore return different values that are still reproducible from the printed seed.
- `RANDOM_DATA_SEED` deliberately shares its name with the paired frontend's forked `contract-data.ts`. The two repos use separate PRNG streams, so the same seed does not produce the same values. The shared name only means that a seed quoted in a failure report is interpreted the same way on both sides.
- `default` fields count as optional. Treating them as required would make `invalidPayloads()` assert a 422 the API cannot return.
- `nullable` fields are still required, so they keep their "missing required field" coverage.
- A `pattern` with no registered sample makes generation throw. This is deliberate, so the generator never emits a value the contract forbids.
- `datetime` and `date` values come from `new Date()`, so they depend on the current time and are not driven by the seed.
- The seed log uses `console.log` with an eslint-disable, because it must reach the terminal even where the logger is mocked.
