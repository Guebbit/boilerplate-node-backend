---
source: tests/cross-cutting/money-conformance.test.ts
source_sha256: 74dcb9336037702a33c5ff401e40cee8dfcb2746554d860d74ff4fdffc3af787
context_sha256: 1c57293b4f1e5c6f8a4ea55fe9817308a3ec5cc95abf79971d5a94cb5a85f045
generated_at: 2026-12-14T12:58:04.295419+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/money-conformance.test.ts

## Purpose
A conformance test that runs the shared cases in `shared/cases/money.cases.yaml` against the TypeScript money implementation in `src/domain-primitives/money.ts`. The same cases must produce identical answers in the PHP twin's money arithmetic, so the YAML file is the cross-language contract. The ISO 4217 currency table stays in `money.ts`, not in this test.

## Key elements
- `numeric`: a Zod schema that accepts a number or one of the strings `'NaN'`, `'Infinity'` and `'-Infinity'`, then converts the value with `Number`. It exists because YAML cannot always carry these as numbers.
- `minor`: a Zod schema for an integer count of minor units.
- `moneyCase`: a Zod discriminated union on `kind`. Each variant extends `caseBase` and selects the function under test:
  - `exponent` checks `minorUnitExponent`.
  - `minor-text` and `minor-number` check `toMinorUnits`, with a string or numeric input respectively.
  - `decimal` checks `toDecimalString`.
  - `fits` checks `fitsCurrency`.
  - `apportion` checks `apportion`.
  - `scale-by-rate` checks `scaleMoneyByRate`.
- `asMoney`: casts a plain number to the branded `Money` type. The cases file holds minor units by definition.
- `describeCases('money', moneyCase, handler)`: registers the suite. The handler switches on `one.kind` and asserts the result with `expect`.

## Relationships
- `src/domain-primitives/money.ts`: the code under test. The file imports `apportion`, `fitsCurrency`, `minorUnitExponent`, `toDecimalString`, `toMinorUnits`, `scaleMoneyByRate` and the `Money` type from it.
- `tests/support/cases.ts`: the import `@tests/cases` supplies `caseBase`, the base schema each case extends, and `describeCases`, the runner that loads and executes the cases.

## Notes
- The assertions for `toMinorUnits`, `toDecimalString`, `fitsCurrency` and `scaleMoneyByRate` use `toBe`, which is `Object.is`. A result of negative zero would therefore fail against the file's plain `0`.
- `apportion` is the only case compared with `toEqual`, because it returns an array of shares.
- The `weights` and `shares` in `apportion` cases are integer minor units. Each weight is cast with `asMoney` before the call.
