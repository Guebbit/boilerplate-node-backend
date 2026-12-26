---
source: src/modules/api-keys/tests/unit/emails.test.ts
source_sha256: ea61bf563900feefb352b4469fb90eb7599c3f4ebe72f3650a3e89c20814ada8
context_sha256: c5f119997b85308afbf6502e22ea23eda11f8ecfaddfc04c16569d77007d9495
generated_at: 2026-12-25T00:19:15.162755+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/tests/unit/emails.test.ts

## Purpose
Unit tests for the four notification emails the API-keys module sends: key minted, keys revoked, key needs replacing, and key revoked by a manager. They check that each email has the right template id, subject and body, that it is localized, and that it names the event that caused it.

## Key elements
- **`the minted notice`**: calls `apiKeyMintedEmail('en', 'partner', 'abc123', '1 January 2031')`. It expects template `api-keys.minted`, the English subject, and `data` containing the page title, greeting, a body with the key name, public id and expiry date, and the advice text. It also expects a non-empty `footer`.
- **`the revoked notice`**: runs `apiKeysRevokedEmail` for each reason (`logout-all`, `password-reset`, `email-change-undo`) with `it.each`. Each case expects template `api-keys.revoked`, a reason-specific body, the keys joined as `list: 'a (1), b (2)'`, and a non-empty footer.
- **`the replace notice`**: runs `apiKeyReplaceEmail` over all seven `KeysReplaceReason` values (`owner-demoted`, `owner-banned`, `owner-deletion-requested`, `owner-removed`, `owner-compromised`, `owner-erased`, `owner-erased-banned`) in `en` and `it`.
  - Each body must contain the key label.
  - `advice` and `subject` must not equal their raw i18n keys (`api-keys.email-replace.advice`, `api-keys.email-replace.subject`). That catches missing translations.
  - A separate test pins the English advice text on how to replace the key.
- **`the revoked-by-manager notice`**: runs `apiKeyRevokedByManagerEmail(locale, key, revoker)` in `en` and `it`. It compares the subject and body with `translator(locale)` output for `api-keys.email-revoked-by-manager.*`. It also checks that the body contains the revoker name and that `advice` is not the raw key.

## Relationships
- Imports `apiKeyMintedEmail`, `apiKeysRevokedEmail`, `apiKeyReplaceEmail`, `apiKeyRevokedByManagerEmail` and the `KeysReplaceReason` type from `src/modules/api-keys/emails.ts`. That file is the code under test.
- Imports `translator` from `@infrastructure/i18n` (`src/infrastructure/i18n/index.ts`). The manager-notice test uses it to compute the expected localized strings.
- `src/infrastructure/i18n/context.ts` is not imported here. It is a graph neighbor, but this file shows no direct interaction with it.

## Notes
- The minted and revoked tests hard-code the English copy. The replace and manager tests are written to work across locales: they use an `it` locale and compare against the translator or against the unresolved key name.
- A missing translation is detected by checking that the output is not the raw i18n key string.
- The `locale` argument is passed as a plain string (`'en'`, `'it'`) in the replace and manager tests.
