---
source: src/infrastructure/http/validation-messages.ts
source_sha256: fcd0ae9e2828064bef46ccd2a66c5ecad935785528c52de5dd7d7a93bb8e953b
context_sha256: a492865deb8df3e4c4376886e1b8fe7947c4c1144ce57ad655955f99b06b0388
generated_at: 2026-12-14T07:55:01.940824+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/validation-messages.ts

## Purpose
Provides localized validation messages for Zod. It installs a global Zod error map, so generated schemas (`@api/schemas.zod`) get translated copy without carrying messages themselves and without changes to codegen. The map runs at parse time and reads the request-scoped `t`, so each message comes out in the caller's language.

## Key elements
- `attributeOf(path)`: returns the human label for the field an issue concerns. It walks the path from the end and returns the first string segment that matches `FIELD_NAME` and has a `validation.attributes.<segment>` label. Numeric indexes and unlabelled segments are skipped. If nothing is labelled, it returns `validation.attribute-fallback` ("This field"), so raw property names never reach users.
- `registerValidationMessages()`: calls `z.config({ customError })` to install the map on the Zod singleton. It is exported for the boot sequence to call explicitly.
- `messageFor(issue)` (internal): maps a raw Zod issue to a translated string by `issue.code`:
  - `invalid_type`: `validation.required` when the input is `undefined`, otherwise `validation.type-<word>`, with the word taken from `TYPE_WORDS` and `other` as the fallback.
  - `too_small` / `too_big`: keys chosen by `sizeKey`. A string with minimum 1 (inclusive) gets `validation.filled`.
  - `invalid_format`: `validation.format-<format>` for the formats in `NAMED_FORMATS` (email, url, uuid, datetime, date, time), otherwise `validation.invalid-format`.
  - `not_multiple_of`, `unrecognized_keys`, `invalid_value`: each has its own key.
  - Any other code: `validation.invalid`.
- `sizeKey` (internal): picks the dictionary key by what is being sized. Strings count characters, arrays/sets/files count items, and everything else is treated as a number. A limit of exactly 1 gets a `-one` variant, and exclusive number bounds get `-exclusive`.

## Relationships
- Imports `t` from `@infrastructure/i18n` (`src/infrastructure/i18n/index.ts`). The i18n context module (`src/infrastructure/i18n/context.ts`) is a neighbor and is presumably where the request-scoped language comes from, but that is not visible in this file.
- `src/app/process-boot.ts` is a neighbor. The docs say `registerValidationMessages` is called from the boot sequence, after the i18n mount.
- `tests/unit/infrastructure/http/validation-messages.test.ts` is the unit test. `tests/support/setup.ts` is also a neighbor.
- `src/infrastructure/http/ids.ts` and `src/infrastructure/adapters/antibot-providers/altcha.ts` are graph neighbors. No interaction with them is visible in this file.

## Notes
- Registration is deliberately not an import side effect. The boot order has to be visible, and `t` must resolve keys before any request is parsed.
- Keys are per constraint, not per field. Each sentence receives the field name through `{{attribute}}`.
- `unrecognized_keys` passes only `keys` and no `attribute`.
- Generic `validation.invalid` is deliberate: a vague but translated message is preferred over a precise one in the wrong language. Union mismatches and bare `.refine()` calls with no message land there.
- `FIELD_NAME` rejects segments containing dots and locale-like keys, which keeps them from being looked up as labels.
- Further reading is in `docs/understand/i18n.md#validation-messages`.
