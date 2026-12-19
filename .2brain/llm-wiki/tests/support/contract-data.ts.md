---
source: tests/support/contract-data.ts
generated_at: 2026-12-19T04:44:09.900954+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/contract-data.ts

## Purpose
A zod v4 schema-driven payload generator used by `tests/contract/request-contract.test.ts` to check that the API honours its own contract for *any* legal input. It complements the hand-written module factories (`src/modules/notes/factories.ts`), which stay in use for deterministic tests. It's an in-repo walker over zod's `_zod.def` rather than a library (`zod-fixture`, `@anatine/zod-mock`, which lag zod majors). It uses a hand-rolled PRNG rather than `@faker-js/faker`, which is ESM-only and can't be loaded by the project's ts-jest/CommonJS setup.

## Key elements
- `validPayload(schema)` — returns a payload that satisfies the schema.
- `invalidPayloads(schema)` — returns payloads that each violate exactly one constraint. Both are documented in the header. Their definitions fall outside the visible part of the file.
- `resolveContractDataSeed()` (exported) — reads `RANDOM_DATA_SEED` if it's a finite number, otherwise returns a fresh random value.
- `createRandom(seed)` — Mulberry32 PRNG returning floats in [0, 1). It isn't cryptographic.
- `ensureSeeded()` — runs once per process. It picks the seed and prints `[contract-data] seed=… (rerun with RANDOM_DATA_SEED=… to reproduce)` via `console.log`.
- Random helpers: `randomInt`, `randomAlpha`, `randomHex`, `randomWords`.
- `ZodCheckDef` / `ZodDef` — typed slices of zod v4's definition shape (`type`, `shape`, `element`, `innerType`, `valueType`, `format`, `pattern`, `checks`, `entries`, `values`, `options`).
- `defOf(schema)` — the single place that reaches into zod's internal `_zod.def` (via `asStub`).
- `checksOf(def)` — returns the unwrapped checks. A schema-level `pattern` is folded in as a `string_format` check.
- `isOptionalField(schema)` — true for `optional` and `default` types, but not `nullable`.
- `unwrapField(schema)` — recursively unwraps `optional`, `nullable` and `default`.
- `EMAIL_SHAPES` — plus-tag, long-TLD and subdomain address generators; one is picked per call.
- `randomStringForFormat(format)` — generates strings for `email`, `url`, `datetime`, `date`, `uuid`/`guid`. Any other format gets random words.
- `satisfyPattern(value, checks)` — swaps in a known sample when a regex check fails. It throws if `sampleForPattern` has no sample for the pattern.
- `clampStringLength` — pads with `x` to the minimum length or cuts to the maximum. The rest of its body is not shown.

## Relationships
- `tests/contract/request-contract.test.ts` — the consumer of the generator.
- `tests/support/stub.ts` — supplies `asStub`, used to type the `_zod.def` access.
- `tests/support/pattern-samples.ts` — supplies `sampleForPattern`. Regex-constrained fields need an entry in its `PATTERN_SAMPLES`.
- `tests/unit/support/contract-data.test.ts` — the unit tests for this file.
- `scripts/mutation/ci/cli.ts` — a graph neighbor. Its interaction isn't visible in the shown portion. It may use `resolveContractDataSeed`, but that is unconfirmed.

## Notes
- The PRNG is seeded once per process, not per call. Repeated calls in one test file therefore give different but reproducible values.
- `RANDOM_DATA_SEED` deliberately shares its name with the paired frontend's own `contract-data.ts` under its `tests/support/unit/` directory. That file is a declared fork and is not kept in step, and the two sides use separate PRNG streams. The same seed does not give the same values, but a seed quoted in a failure report means the same thing in both repos.
- `default` fields are treated as optional. Otherwise `invalidPayloads()` would assert a 422 for a missing field that the API accepts.
- Nullable fields stay required, which preserves "missing required field" coverage.
- A regex pattern with no registered sample throws instead of emitting an illegal value, so a generator gap can't look like an endpoint bug.
- `datetime` and `date` values come from `new Date()`, so they vary with the current time and are not seeded.
- Deterministic scenarios should keep using the hand-written factories. This generator is additive.
