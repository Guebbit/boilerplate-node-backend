---
source: src/infrastructure/http/validation-messages.ts
source_sha256: fcd0ae9e2828064bef46ccd2a66c5ecad935785528c52de5dd7d7a93bb8e953b
context_sha256: a492865deb8df3e4c4376886e1b8fe7947c4c1144ce57ad655955f99b06b0388
generated_at: 2026-12-14T10:46:12.277824+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/validation-messages.ts

## Purpose
Provides localized validation messages by installing a global Zod error map. Generated schemas (`@api/schemas.zod`) carry no messages, so this file translates every Zod issue into the caller's language at parse time, using the request-scoped `t`. No codegen changes are needed.

## Key elements
- `attributeOf(path)` (exported): returns the human label for the field an issue is about. It walks the path from the end and returns the first string segment that matches `FIELD_NAME` and has a `validation.attributes.<segment>` label. Numeric indexes and unlabelled segments are skipped. If nothing matches, it returns `validation.attribute-fallback` ("This field"), so raw property names never reach users.
- `registerValidationMessages()` (exported): calls `z.config({ customError })` so `messageFor` handles every issue. It is a function rather than an import side effect so the boot ordering stays explicit.
- `messageFor` (internal): maps a raw Zod issue to a translated string by `issue.code`:
  - `invalid_type`: `validation.required` when the input is `undefined`, otherwise `validation.type-<word>`, with the word taken from `TYPE_WORDS` and falling back to `other`.
  - `too_small` / `too_big`: a string with minimum 1 (inclusive) maps to `validation.filled`. Otherwise `sizeKey` picks the key.
  - `invalid_format`: `validation.format-<format>` for the formats in `NAMED_FORMATS` (email, url, uuid, datetime, date, time), otherwise `validation.invalid-format`.
  - `not_multiple_of`, `unrecognized_keys`, `invalid_value`: each has its own key.
  - Any other code: the generic `validation.invalid`.
- `sizeKey` (internal): chooses the unit from `issue.origin` (string, items for array/set/file, number for the rest). It adds `-one` when the limit is 1 and `-exclusive` for exclusive number bounds.
- `TYPE_WORDS`, `NAMED_FORMATS`, `FIELD_NAME`, `NO_LABEL`: lookup tables and constants.

## Relationships
- `@infrastructure/i18n` (`index.ts`): supplies `t`, which resolves every key and label. `context.ts` is the request-scoped i18n context behind it. The module header says `t` reads the request language at parse time.
- `src/app/process-boot.ts`: expected to call `registerValidationMessages()` during boot, after the i18n mount it depends on.
- `src/infrastructure/http/ids.ts` and `src/infrastructure/adapters/antibot-providers/altcha.ts`: graph neighbors. The file's content shows no direct interaction with either.
- `tests/unit/infrastructure/http/validation-messages.test.ts`: unit tests for this module. `tests/support/setup.ts` is test setup that is also a graph neighbor.

## Notes
- Keys are per constraint, not per field. Each sentence names the field through the `{{attribute}}` placeholder (Laravel's `:attribute`).
- `unrecognized_keys` passes only `keys`, not `attribute`.
- `FIELD_NAME` rejects segments containing dots and indexes, so locale-like keys are never used as labels.
- Unnamed issue codes (union mismatches, bare `.refine()`) deliberately answer a vague but translated message instead of Zod's English.
- Because the map is installed on the Zod singleton, it is global. It only works once `registerValidationMessages()` has run and `t` can resolve keys.
