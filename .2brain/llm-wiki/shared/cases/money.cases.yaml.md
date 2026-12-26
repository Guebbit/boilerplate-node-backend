---
source: shared/cases/money.cases.yaml
source_sha256: 7b7eeb2464979a97506f002ac7ef13387e6c4831efc56634cd66b6578b714fc1
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:24:49.635231+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/money.cases.yaml

## Purpose
A shared table of test cases for money handling, expressed as whole minor units. It defines how the ISO 4217 exponent table, which the header says stays in `money.ts`, must be read. The cases are data only, so any implementation can check itself against the same expectations.

## Key elements
The file has one top-level `cases:` list. Each entry has a `name` and a `kind`, plus fields that depend on the kind:

- `exponent` (`currency`, `exponent`): the decimal places for a currency code. Unlisted codes get 2, and lowercase codes count as unlisted (`jpy` gives 2).
- `minor-text` (`value`, `currency`, `minor`): converts decimal text to minor units by moving digits, never by float. It rounds half away from zero on the first dropped digit. Only plain `-?digits[.digits]` takes this path. Exponent form (`1e3`), a leading dot (`.5`) and padding are read as numbers instead. Non-numeric or empty text gives 0, and `-0` gives 0.
- `minor-number` (`value`, `currency`, `minor`): `round(value * 10^exponent)`, with halves rounded toward +infinity. `NaN`, `±Infinity` and negative zero all give 0.
- `decimal` (`minor`, `currency`, `decimal`): converts minor units to the decimal text the API publishes, padded to the currency's places, with the sign kept.
- `fits` (`amount`, `currency`, `fits`): whether the text has no more places than the currency's minor unit. `NaN` and `Infinity` never fit.
- `apportion` (`total`, `weights`, `shares`): splits the total by weight. Each share is floored, and the leftover goes to the largest weight, or the first one on a tie. All-zero weights, a zero total or empty weights give zeros or an empty list.
- `scale-by-rate` (`amount`, `rate`, `result`): `round(amount * rate)`, with halves toward +infinity, so -252.5 gives -252. A `NaN` rate gives 0.

## Relationships
No graph neighbors are listed, and the file does not import or reference any other file in the graph. The header comment mentions `money.ts` as the home of the exponent table, but this is a prose reference only. The file's own text does not name any runner or consumer.

## Notes
- Exponent 2 is the default. JPY, KRW and ISK have 0, KWD, BHD and IQD have 3, and CLF has 4. The file also pins MGA and MRU at 2.
- The file deliberately differs from CLDR (`Intl`). HUF, IDR, COP, PKR, LBP and MGA are 2 here where CLDR says 0, and IQD is 3 where CLDR says 0. Only HUF, IDR, MGA and IQD have explicit exponent cases. COP, PKR and LBP are covered only by the header comment.
- Rounding differs by path. Text rounds half away from zero, so `-19.995` gives -2000. Numbers and rates round half toward +infinity, so `-0.5` JPY gives 0. Text `1.005` gives 101, which a float multiplication would miss.
- Case entries are inline YAML flow maps, and longer ones are wrapped across lines.
