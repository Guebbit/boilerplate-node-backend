---
source: tests/unit/infrastructure/http/validation-messages.test.ts
source_sha256: 795a351f7d0e6002a6ea603dcc0cfbb6e4657b0acb1bc5b071ca7d518a9ac54b
context_sha256: cbad1b177617972520dac1023ae1b92218b4a46cf319ff361e6cc4531cf565c4
generated_at: 2026-12-14T09:09:22.166837+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/validation-messages.test.ts

## Purpose
Unit tests for `registerValidationMessages()`, which installs a global Zod error map. The tests parse real Zod schemas instead of calling the mapper directly, because the map lives on the Zod singleton and parsing is the only path a request takes through it. The aim is to catch any issue that silently falls back to Zod's own English text, which looks like a valid message rather than a bug.

## Key elements
- `dictionary` / `copy`: the shipped English locale dictionary (read with `readLocaleDictionary('en')`) and its `validation` section. Expectations use these so no sentence is retyped in the test.
- `render(key, values)`: builds the expected sentence with `translator('en')('validation.<key>', values)`, the same `t` the map uses.
- `messageOf` / `messagesOf`: assert that a parse fails, then return the first issue's message or all issue messages.
- `field(name, schema)`: wraps a schema in a one-field object so the field label is part of every assertion.
- `beforeAll`: calls `registerValidationMessages()`.
- Test groups:
  - Missing versus wrongly-typed fields: `required`, the `type-*` keys, and null not being reported as "required".
  - Field label resolution: innermost labelled path segment, skipping array indexes, falling back to the segment above, then to `attribute-fallback`. Also checks that the message follows the request locale, using Italian via `runWithLocale('it', ...)`.
  - Size constraints for strings, numbers, arrays and sets: the units, "one" variants that are not pluralised, "filled" for `min(1)`, and exclusive bounds (`gt`/`lt`).
  - Named formats: email, url, uuid, datetime, date, time, plus the generic `invalid-format` for a bare regex.
  - Other constraints: `not-multiple-of`, `unrecognized-keys` (comma-separated), and the enum `invalid-value` listing accepted values.
  - No fallthrough to Zod English: a message-less `.refine()` gives `invalid`, a failed union does not contain "Invalid input", and every issue of a multi-error parse is translated.

## Relationships
- `src/infrastructure/http/validation-messages.ts` is the module under test, through its `registerValidationMessages` export.
- `src/infrastructure/i18n` (the index, which re-exports `readLocaleDictionary`, `runWithLocale` and `translator`) supplies the locale dictionaries and the translator, and sets the per-request locale. The test uses these to compute expected strings and to check Italian output.
- The other listed neighbors are not imported here.

## Notes
- Labels come from `validation.attributes.*` in the dictionary (for example `text`, `pageSize`, `title`, `sort`, `status`, `page`, `body`). A field name with no entry, such as `unlabelledField`, exercises the fallback phrase.
- Tests assert the exact rendered string, except the union and null cases, which only assert what the message is not.
- The Zod calls are the v4 top-level forms (`z.email()`, `z.url()`, `z.iso.datetime()`, `z.strictObject`).
