---
source: tests/support/pattern-samples.ts
source_sha256: 94b40215d6927c50a410e26ef40ac630bdadf3b5ddd49fc19be8165d8ce73f6b
context_sha256: 11890061a6fa597e78de28bb589158ab33a7fb06f3fcd61df74c62b489bd7454
generated_at: 2026-12-14T08:49:10.056665+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/pattern-samples.ts

## Purpose
Holds a single table of known-good strings for `pattern` regexes that the OpenAPI contract declares but that a generator cannot build a value for on its own. Every generator that walks the contract shares the table, so a tricky pattern is registered once. A generator that finds no entry fails loudly instead of emitting a value the contract forbids.

## Key elements
- `PATTERN_SAMPLES` (module-private): a `Record<string, string>` keyed on the regex source exactly as `openapi.yaml` writes it. This is also what `RegExp.source` gives on the generated zod schema. Entries cover locale tags, country and currency codes, the shared Id (an ObjectId-shaped string), identifier-like strings, a payment-method reference, decimal amounts, a buyer VAT number and an https-only URL.
- `usesLookaround(source)`: returns true when the source contains `(?=`, `(?!`, `(?<=` or `(?<!`. `fast-check`'s `stringMatching` cannot build strings for lookaround patterns.
- `sampleForPattern(source)`: returns the registered sample for a pattern, or `undefined` when there is no entry.

## Relationships
The neighbors `contract-data.ts`, `spec-arbitraries.ts` and `spec-walk.ts` are the generators and contract walkers that this table serves. The module doc says the table is shared by "every generator that walks the contract", and that both the OpenAPI-side and zod-side generators find the same entry from their own half of the contract. The file itself imports nothing, so it only exports to them.

## Notes
- Keys must match the regex source character for character. Backslashes are doubled in the TS string literal, for example `'^[\\d_-]*[A-Za-z][\\w-]*$'`. The `\w` form is how the generated zod schema spells `[A-Za-z0-9_]`.
- Some samples are chosen to satisfy business rules, not just the regex:
  - `EUR` is the shop's own currency, so refund and checkout currency comparisons pass.
  - The Id sample is ObjectId-shaped, so it is an id the backend would accept.
  - The payment-method sample must contain a letter, so a card number is refused.
- `usesLookaround` inspects the regex source on purpose. This avoids catching the library's error message, which could change in a library upgrade.
- Two decimal-amount patterns (signed and non-negative) share the sample `'1.00'`.
