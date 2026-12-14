---
source: tests/cross-cutting/money-conformance.test.ts
source_sha256: 74dcb9336037702a33c5ff401e40cee8dfcb2746554d860d74ff4fdffc3af787
context_sha256: 1c57293b4f1e5c6f8a4ea55fe9817308a3ec5cc95abf79971d5a94cb5a85f045
generated_at: 2026-12-14T08:30:27.857967+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/money-conformance.test.ts

## Purpose
Conformance test that runs the shared cases in `shared/cases/money.cases.yaml` against the TypeScript money primitives in `src/domain-primitives/money.ts`. The PHP twin's money arithmetic must produce identical answers for the same cases. The ISO 4217 currency table is not duplicated here; it stays in `money.ts`.

## Key elements
- `numeric`: Zod schema accepting a number or the strings `'NaN'`, `'Infinity'`, `'-Infinity'`, transformed with `Number`. This covers values YAML cannot always carry as numbers.
- `minor`: Zod schema for an integer count of minor units.
- `moneyCase`: Zod discriminated union on `kind`, built by extending `caseBase`. Each variant selects a function under test:
  - `exponent`: `minorUnitExponent`
  - `minor-text` and `minor-number`: `toMinorUnits`, with a string or numeric input
  - `decimal`: `toDecimalString`
  - `fits`: `fitsCurrency`
  - `apportion`: `apportion`
  - `scale-by-rate`: `scaleMoneyByRate`
- `asMoney`: casts a plain integer to the branded `Money` type, since the cases file holds minor units by definition.
- `describeCases('money', moneyCase, ...)`: registers the cases. The callback switches on `one.kind` and asserts the matching function's output (`toBe`, or `toEqual` for `apportion` shares).

## Relationships
- `src/domain-primitives/money.ts`: the code under test. The file imports `apportion`, `fitsCurrency`, `minorUnitExponent`, `toDecimalString`, `toMinorUnits`, `scaleMoneyByRate` and the `Money` type from it.
- `tests/support/cases.ts`: supplies `caseBase` (the shared base schema for each case variant) and `describeCases` (the harness that loads and runs the cases). It is imported through the `@tests/cases` alias.

## Notes
- `toBe` uses `Object.is`, so a result of negative zero would fail against the cases file's plain `0`.
- The `scale-by-rate` and `minor-number` cases can use `NaN` or `±Infinity` through the `numeric` schema.
- `expect` is used without an import, so it is presumably a global from the test runner.
