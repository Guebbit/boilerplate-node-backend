---
source: tests/support/pattern-samples.ts
source_sha256: 94b40215d6927c50a410e26ef40ac630bdadf3b5ddd49fc19be8165d8ce73f6b
context_sha256: 11890061a6fa597e78de28bb589158ab33a7fb06f3fcd61df74c62b489bd7454
generated_at: 2026-12-14T13:28:40.748332+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/pattern-samples.ts

## Purpose
Holds a single table of known-good strings for regex `pattern`s that the contract (`openapi.yaml`) declares but that a generator can't build a value for on its own. Every generator that walks the contract shares this table, so a tricky pattern is registered once. A generator that finds no entry fails loudly, rather than emitting a value the contract forbids.

## Key elements
- `PATTERN_SAMPLES` (module-private): a `Record<string, string>` keyed on the regex source exactly as `openapi.yaml` writes it. This is also what `RegExp.source` returns on the generated zod schema. Entries cover:
  - locale tags (`'it'`)
  - country code (`'IT'`)
  - currency code (`'EUR'`, the shop's own currency, so payloads also pass refund and checkout currency-comparison rules)
  - the shared Id (an ObjectId-shaped `'65dc8a99604c307b702b5ccc'`)
  - identifier-shaped strings (`'abc'`, `'it'`)
  - `paymentMethodRef` (`'pm_card_visa'`)
  - decimal amounts (`'1.00'`)
  - buyer VAT number (`'IT01234567890'`)
  - an https-only URL (`'https://example.com/hook'`)
- `usesLookaround(source)`: returns true if the regex source contains `(?=`, `(?!`, `(?<=` or `(?<!`. `fast-check`'s `stringMatching` can't build strings for lookaround patterns.
- `sampleForPattern(source)`: returns the registered sample for a pattern, or `undefined` if there is none.

## Relationships
The neighbors `contract-data.ts`, `spec-arbitraries.ts` and `spec-walk.ts` are the generators and walkers this file serves, and the module comment says the table is shared by "every generator that walks the contract". The file has no imports, so none of those links are visible in its code. Which of them calls `usesLookaround` and `sampleForPattern` isn't shown here.

## Notes
- Keys must match the contract's regex source character for character, including escaping (e.g. `'^[\\d_-]*[A-Za-z][\\w-]*$'`). The `\w` form is how the generated zod schema spells `[A-Za-z0-9_]`, so the table has a separate key for it.
- `usesLookaround` inspects the regex source rather than catching `fast-check`'s "Assertions of kind Lookahead not implemented yet!" error. The error message could change with a library upgrade.
