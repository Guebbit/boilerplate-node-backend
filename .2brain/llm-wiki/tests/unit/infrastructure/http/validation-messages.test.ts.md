---
source: tests/unit/infrastructure/http/validation-messages.test.ts
source_sha256: 795a351f7d0e6002a6ea603dcc0cfbb6e4657b0acb1bc5b071ca7d518a9ac54b
context_sha256: cbe4ca8f0b7ccda91dd85532d0e0554bf5106d9b45c708a13c6330d142cad91f
generated_at: 2026-12-14T13:52:43.379359+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/validation-messages.test.ts

## Purpose
Unit tests for the Zod global error map installed by `registerValidationMessages()`. The tests parse real Zod schemas instead of calling the mapper directly, because parsing is the only path a request takes through the map. Each branch is asserted against the shipped English copy, rendered with the field's label. The goal is to catch a message silently falling back to Zod's own English, which looks like a valid message rather than a bug.

## Key elements
- `dictionary` / `copy`: the English locale dictionary (`readLocaleDictionary('en')`) and its `validation` section. Expected sentences are built from this copy, so the tests don't retype any text.
- `render(key, values)`: fills a `validation.<key>` sentence using `translator('en')`, the same `t` the map uses.
- `messageOf` / `messagesOf`: assert that a `safeParse` fails, then return the first issue's message or all issue messages.
- `field(name, schema)`: wraps a schema in a one-field object so the field label is part of what's asserted.
- `beforeAll`: calls `registerValidationMessages()`.
- Test groups:
  - **Missing vs wrongly-typed:** `required`, the `type-*` keys (string, number, integer, boolean, array, object, other), and a `null` value that must not answer "required".
  - **Field label resolution:** innermost labelled path segment, indexes skipped, unlabelled segments skipped in favour of the segment above, `attribute-fallback` when nothing is labelled, and the Italian locale via `runWithLocale('it', …)`.
  - **Size constraints:** string (characters), number (value), and array/set (items) minimums and maximums. Covers `filled` for a minimum of 1, the `-one` singular variants, and the `-exclusive` variants for `gt`/`lt`.
  - **Formats:** `format-email`, `-url`, `-uuid`, `-datetime`, `-date`, `-time`, and `invalid-format` for a bare regex.
  - **Other named constraints:** `not-multiple-of` (with `divisor`), `unrecognized-keys` (comma-joined keys), and `invalid-value` (enum values).
  - **No fall-through to Zod English:** a message-less `.refine()` gives `invalid`, a failed union doesn't contain "Invalid input", and a multi-error parse translates every issue.

## Relationships
- `src/infrastructure/http/validation-messages.ts`: the module under test. Only `registerValidationMessages` is imported, and it installs the error map on the Zod singleton.
- `src/infrastructure/i18n/index.ts`: the barrel the test imports `readLocaleDictionary`, `runWithLocale` and `translator` from. These supply the dictionary, the locale context and the translator.
- `src/infrastructure/i18n/catalog.ts` and `src/infrastructure/i18n/context.ts`: not imported directly. They sit behind the i18n barrel, which presumably provides the locale dictionary reading and the per-request locale (`runWithLocale`) that the tests use.

## Notes
- Expected strings are always generated from the real English dictionary, so editing the copy won't break the tests, but a missing or renamed key will.
- The test uses `z.email()`, `z.iso.datetime()`, and `z.url()`, which are Zod 4 style APIs.
- Test fields such as `sort`, `page`, `pageSize`, `status`, `title`, `text` and `body` are used because they have labels in `validation.attributes`. `unlabelledField` is deliberately absent from that map to exercise the fallback.
- The locale test only runs an Italian parse inside `runWithLocale`. Other tests rely on the default locale being English.
