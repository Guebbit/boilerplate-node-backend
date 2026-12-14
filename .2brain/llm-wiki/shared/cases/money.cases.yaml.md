---
source: shared/cases/money.cases.yaml
source_sha256: 7b7eeb2464979a97506f002ac7ef13387e6c4831efc56634cd66b6578b714fc1
context_sha256: ba7fa14c0e1877b7a41f15a90f535b264a8f25cad2614a2764532775b52d4eb7
generated_at: 2026-12-14T07:29:08.654357+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/money.cases.yaml

## Purpose
A shared, language-neutral table of test cases that pin down how money is handled as whole minor units (cents, yen, fils, etc.). The ISO 4217 exponent table itself lives in `money.ts`. These cases define how every implementation must read that table and do the arithmetic around it. Exponent 2 is the default. JPY, KRW and ISK have 0, KWD/BHD/IQD have 3, and CLF has 4.

## Key elements
The file has a single top-level `cases:` list. Each entry has a `name`, a `kind`, and the inputs and expected output for that kind:

- `exponent` (`currency` → `exponent`): decimal places for a currency. An unlisted code gets 2, and lookup is case-sensitive, so `jpy` gets 2.
- `minor-text` (`value`, `currency` → `minor`): converts decimal text to minor units by moving digits, never by float.
  - Rounding is half away from zero, decided by the first dropped digit only.
  - `-0` and `-0.00` give 0.
  - Only plain `-?digits[.digits]` takes this path. `.5` and `1e3` are read as numbers, and `abc` and the empty string give 0.
- `minor-number` (`value`, `currency` → `minor`): converts a number with `round(value * 10^exponent)`, rounding half toward +infinity. `-0.5` JPY gives 0. NaN and ±Infinity give 0.
- `decimal` (`minor`, `currency` → `decimal`): formats minor units as API decimal text, padded to the currency's places (`0` EUR → `'0.00'`). It keeps the sign of negative amounts.
- `fits` (`amount`, `currency` → `fits`): true if the text has no more decimal places than the currency allows. `'NaN'` and `'Infinity'` never fit.
- `apportion` (`total`, `weights` → `shares`): floors every share, then gives the leftover to the largest weight, or to the first one on a tie. All-zero weights, a zero total, or no weights give all zeros (or an empty list).
- `scale-by-rate` (`amount`, `rate` → `result`): computes `round(amount * rate)`, half toward +infinity, so `-505 × 0.5` is `-252`. A NaN rate gives 0.

## Relationships
`shared/cases/env-booleans.cases.yaml` is a sibling case file in the same directory. It likely follows the same shared-cases convention, but this file has no direct reference to it.

## Notes
- Several exponents deliberately differ from CLDR/`Intl`. HUF, IDR, COP, PKR, LBP and MGA are 2 where CLDR says 0, and IQD is 3 where CLDR says 0. An implementation based on `Intl` will fail these cases.
- Text and number conversions round differently. Text rounds half away from zero, so `'-19.995'` gives `-2000`. Numbers round half toward +infinity, so `-0.5` gives `0`. `'1.005'` EUR gives 101 from text, which avoids the float trap.
- The inline `{ ... }` flow-style entries appear to be formatter output, so keep that style when adding cases.
