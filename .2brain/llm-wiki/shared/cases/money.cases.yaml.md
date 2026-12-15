---
source: shared/cases/money.cases.yaml
source_sha256: 7b7eeb2464979a97506f002ac7ef13387e6c4831efc56634cd66b6578b714fc1
context_sha256: c2500ac8983dfa2347d3a2e0b52fa328afa4eedfed5f3cafed52305e33f1cd15
generated_at: 2026-12-14T10:18:52.124791+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/money.cases.yaml

## Purpose

A shared, language-neutral table of test cases for money handling, where money is whole minor units (e.g. cents). It pins down how both sides must read the ISO 4217 exponent table, which itself stays in `money.ts`. Exponent 2 is the default; the file records the deviations (JPY/KRW/ISK 0, KWD/BHD/IQD 3, CLF 4) and the currencies where this project deliberately differs from CLDR/`Intl` (HUF, IDR, COP, PKR, LBP are 2 here; IQD is 3).

## Key elements

The file has a single top-level `cases:` list. Each entry has a `name`, a `kind`, and kind-specific fields:

- `exponent` (`currency`, `exponent`): maps a currency code to its decimal places. An unlisted code, including a lowercase one like `jpy`, gets 2.
- `minor-text` (`value`, `currency`, `minor`): converts decimal text to minor units by moving digits, never via float. It rounds half away from zero on the first dropped digit. Only plain `-?digits[.digits]` takes this path. Exponent form (`1e3`), a leading dot (`.5`), and padding are read as numbers, and non-numeric or empty text gives 0.
- `minor-number` (`value`, `currency`, `minor`): converts a number with `round(value * 10^exponent)`, rounding half toward +infinity. NaN, ±Infinity and negative zero all give 0.
- `decimal` (`minor`, `currency`, `decimal`): converts minor units to the decimal text the API publishes, padded to the currency's places.
- `fits` (`amount`, `currency`, `fits`): reports whether decimal text has no more places than the currency's minor unit. `NaN` and `Infinity` never fit.
- `apportion` (`total`, `weights`, `shares`): splits a total over weights. Every share is floored, then the leftover goes to the largest weight (the first on a tie). All-zero weights, a zero total, or no weights give zeros or an empty list.
- `scale-by-rate` (`amount`, `rate`, `result`): computes `round(amount * rate)`, half toward +infinity, so -252.5 gives -252. A non-finite rate gives 0.

## Relationships

- `shared/cases/log-redaction.cases.yaml` is a sibling case file in the same directory. The content here shows no direct interaction with it.

## Notes

- The header says the exponent table itself lives in `money.ts`, and these cases define how that implementation, and any other consumer, must read it.
- Rounding differs by path. Text rounds half away from zero (`-19.995` gives -2000). Numbers and rates round half toward +infinity (`-0.5` JPY gives 0, and -505 × 0.5 gives -252).
- `'1.005'` as text gives 101, which a float multiply would get wrong. This is the reason the text path exists.
- Several cases have non-obvious expected values: `'-0'` and `'-0.00'` give 0, and a leftover unit in `apportion` goes to the largest weight rather than the first (`[1, 3, 3]` over 10 gives `[1, 5, 4]`).
- The file is formatted with 4-space indentation and flow-style mappings that are wrapped by a formatter, so keep that style when adding cases.
