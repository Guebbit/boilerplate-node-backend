---
source: tests/support/knobs.ts
source_sha256: 228a6b166089a133b42601ce192d28fbbc9d28f721a6659a3a01a326082b9d14
context_sha256: 9199d68b1332b43d79dfae769db164b605ba07a34768a3a223389798d0003b24
generated_at: 2026-12-14T13:27:43.436629+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/knobs.ts

## Purpose
Central place for the "depth knobs" of the generative test suites (property tests, fuzz tests, races). Each knob is a count read from `process.env` that controls how hard a suite pushes the machine, so a weak machine can trade rigour for time and memory, or a developer can raise a value to hunt something specific. The values only change what a suite asks, because nothing under `src/` reads them.

## Key elements
- `countKnob(name, fallback, minimum)` reads an env var through `positiveInteger`. It returns `fallback` if the var is unset or unparseable, and otherwise returns the parsed value clamped to at least `minimum`.
- `FUZZ_RUNS_PER_OPERATION` is the `TEST_FUZZ_RUNS` knob, with default 12 and minimum 1. It sets the number of requests the fuzz suite sends to each operation.
- `PROPERTY_RUNS` is the `TEST_PROPERTY_RUNS` knob, with default 300 and minimum 10. It sets the number of cases per property over pure functions.

## Relationships
- Imports `positiveInteger` from `scripts/testing/machine-budget.ts`, which does the env-string parsing.
- The property and fuzz suites are the likely consumers: `src/modules/notes/tests/unit/lifecycle.property.test.ts`, `tests/unit/domain-primitives/money.property.test.ts`, `tests/fuzz/endpoints.fuzz.test.ts` and `tests/fuzz/negative.fuzz.test.ts`.
- `tests/support/race.ts` is listed as a neighbor. The module doc mentions race participant counts as a kind of knob, but this file defines no race knob.

## Notes
- Unparseable input is treated as unset, not as zero. A typo falls back to the default instead of producing a suite that runs no cases and passes.
- The floors exist because `numRuns: 0` and a race of one would both pass silently, so neither value can be reached.
- `jest.config.js` fills `process.env` from `.env` in the main process, using an allowlist of exactly these names. Workers never load `.env` themselves (see `docs/reference/tests.md#tests-never-load-env`). A new knob therefore has to be added to that allowlist to be picked up from `.env`.
- Keep `TEST_FUZZ_RUNS` low by default. Each operation runs that many requests against a real in-memory Mongo and auth limiters that are raised but finite.
- `TEST_PROPERTY_RUNS` costs CPU but almost no memory, so it is the last knob to turn down on a RAM-limited machine and the first to turn down to meet a deadline.
