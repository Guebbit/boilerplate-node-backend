---
source: shared/cases/money.cases.yaml
source_sha256: 7b7eeb2464979a97506f002ac7ef13387e6c4831efc56634cd66b6578b714fc1
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:36:49.312940+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/money.cases.yaml

## Purpose
A shared, language-neutral table of test cases for money handling, where amounts are whole minor units. The ISO 4217 exponent table itself lives in `money.ts`. These cases define how every implementation must read that table and the helpers built on it. The default exponent is 2, with exceptions such as JPY/KRW/ISK at 0, KWD/BHD/IQD at 3 and CLF at 4.

## Key elements
The file has a single top-level `cases:` list. Each entry is a flow-style map with a `name` and a `kind`, plus fields that depend on the kind:

- `exponent` (`currency` → `exponent`): decimal places for a currency code. Unlisted codes get 2. Lookup is case-sensitive, so `jpy` gets 2.
- `minor-text` (`value`, `currency` → `minor`): decimal text to minor units by moving digits, never by float.
  - Rounds half away from zero on the first dropped digit only. For example, `1.005` gives 101 and `-19.995` gives -2000.
  - Only plain `-?digits[.digits]` takes this path. `.5` and `1e3` are read as numbers, and `abc` or an empty string gives 0.
  - `-0` and `-0.00` give 0.
- `minor-number` (`value`, `currency` → `minor`): `round(value * 10^exponent)`, half toward +infinity. So `-0.5` JPY gives 0. NaN, ±Infinity and negative zero give 0.
- `decimal` (`minor`, `currency` → `decimal`): minor units to decimal text, padded to the currency's places and keeping the sign (`0` gives `'0.00'`).
- `fits` (`amount`, `currency` → `fits`): whether the text has no more places than the currency allows. `NaN` and `Infinity` never fit.
- `apportion` (`total`, `weights` → `shares`): floors every share, then gives the leftover to the largest weight, or to the first on a tie. All-zero weights, a zero total and an empty weights list give zeros or an empty list.
- `scale-by-rate` (`amount`, `rate` → `result`): `round(amount * rate)`, half toward +infinity, so -505 × 0.5 gives -252. A NaN rate gives 0.

## Relationships
No graph neighbors. The file is data only and contains no code.

## Notes
- HUF, IDR, COP, PKR, LBP and MGA are set to 2 even though CLDR (`Intl`) says 0. IQD is set to 3 where CLDR says 0. The expected values follow these cases, not `Intl`.
- Rounding differs by path. Text rounds half away from zero. Numbers and rates round half toward +infinity. The two only differ for negative halves.
- Case values are quoted strings for text input and bare YAML scalars for number input. This keeps the text path and the number path distinct.
