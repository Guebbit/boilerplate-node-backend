---
source: tests/support/knobs.ts
source_sha256: 228a6b166089a133b42601ce192d28fbbc9d28f721a6659a3a01a326082b9d14
context_sha256: 94374f6818b0f55edb829fccddbdb1b6fd95ef54490d12fcea1b9282795ef066
generated_at: 2026-12-14T08:48:46.760223+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/knobs.ts

## Purpose

Central place for the "depth knobs" of the generative test suites (property and fuzz tests): how many cases a property explores and how many requests the fuzzer fires. Values come from environment variables, so a weak machine can trade rigour for time and memory, or a developer can turn them up to hunt for something specific. Nothing under `src/` reads these, so a knob changes what a suite asks, never what the code answers.

## Key elements

- `countKnob(name, fallback, minimum)`: reads `process.env[name]` through `positiveInteger`. An unset or unparseable value yields `fallback`. Otherwise it returns the parsed value, floored at `minimum`.
- `FUZZ_RUNS_PER_OPERATION`: the `TEST_FUZZ_RUNS` knob. Default 12, minimum 1. It is the number of requests thrown at each operation.
- `PROPERTY_RUNS`: the `TEST_PROPERTY_RUNS` knob. Default 300, minimum 10. It is the number of cases per property over pure functions.

## Relationships

- Imports `positiveInteger` from `scripts/testing/machine-budget.ts` for parsing.
- `FUZZ_RUNS_PER_OPERATION` and `PROPERTY_RUNS` are the exports meant for the neighboring suites:
  - Fuzz suites: `tests/fuzz/endpoints.fuzz.test.ts` and `tests/fuzz/negative.fuzz.test.ts`.
  - Property suites: `src/modules/notes/tests/unit/lifecycle.property.test.ts` and `tests/unit/domain-primitives/money.property.test.ts`.

## Notes

- Bad input falls back to the default rather than to zero. A typo therefore cannot produce a suite that runs no cases and passes.
- The minimums exist for the same reason. `numRuns: 0` or a race of one would pass silently, so neither value is reachable.
- The env vars are populated from `.env` by `jest.config.js` in the main process, via an allowlist of exactly these names, before workers fork. Workers never load `.env` themselves. A new knob would need to be added to that allowlist.
- The fuzz default is deliberately small. Each operation is multiplied by the run count against a real in-memory Mongo and auth limiters that are raised but finite.
- Property runs are cheap on memory (no DB or HTTP), so `TEST_PROPERTY_RUNS` is the last knob to lower on a RAM-starved machine.
