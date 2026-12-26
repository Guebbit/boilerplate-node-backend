---
source: src/modules/api-keys/emails.ts
source_sha256: 7546a784a5171e7e5d8bcc25960fd91f3a43c14bd685ffb3f8084066ecc980d6
context_sha256: 6114725f367612d8517386c1674e8274d351654043352e026b023941a835025a
generated_at: 2026-12-25T00:15:11.349503+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/emails.ts

## Purpose
Builds the content of every email the api-keys module sends. Each function takes a locale plus a few values and returns finished, translated text as an `EmailContent` (template name, subject and data). The templates only interpolate this text and do no translating of their own. It follows the same rule as `@modules/account/emails`.

## Key elements
- `KeysRevokedReason`: `SessionsRevokedReason` without `'password-change'`. A password change doesn't revoke keys, because a key acts as itself with fixed rights.
- `KeysReplaceReason`: a union of `owner-demoted`, `owner-banned`, `owner-deletion-requested`, `owner-removed`, `owner-compromised`, `owner-erased` and `owner-erased-banned`. It says what happened to the account that created the key.
- `apiKeyMintedEmail(locale, keyName, credential, expires)`: goes to the person who just minted a credential, so a stolen session minting a key isn't silent. It uses template `api-keys.minted`. It carries only the public display id, never the secret, and no link that acts.
- `apiKeysRevokedEmail(locale, reason, credentials)`: sent when all of a person's credentials were revoked at once. It uses template `api-keys.revoked`. The body key is `body-<reason>`, and the credentials are joined with `", "` into `list`.
- `apiKeyReplaceEmail(locale, reason, key)`: goes to the people who manage keys when the key's owner left, lost rights or was compromised. It uses template `api-keys.replace`. The body key is `body-<reason>`. It names the key, never the person.
- `apiKeyRevokedByManagerEmail(locale, key, revoker)`: goes to the key's owner and the other managers when one manager revokes a key. It uses template `api-keys.revoked-by-manager`. The body includes the revoker's username.

## Relationships
- `src/infrastructure/adapters/mailer.ts`: supplies the `EmailContent` type that every function returns. `tests/unit/infrastructure/adapters/mailer-templates.test.ts` is a neighbor test file.
- `src/infrastructure/i18n/index.ts`: supplies `translator(locale)`, which resolves the translation keys used by every email.
- `src/modules/account/index.ts`: supplies the `SessionsRevokedReason` type that `KeysRevokedReason` is derived from.
- `src/modules/api-keys/tests/unit/emails.test.ts`: the unit tests for this file.
- `src/modules/api-keys/services/api-keys.ts`, `src/modules/api-keys/services/notices.ts`, `src/modules/api-keys/services/owner-changes.ts` and `src/modules/api-keys/index.ts` sit next to this file in the graph. From the file alone, I can't tell which of them calls which builder.

## Notes
- Every function returns the same `data` shape: `locale`, `pageMetaTitle`, `greeting`, `body`, `advice` and `footer`. `apiKeysRevokedEmail` also adds `list`.
- `locale` is the recipient's own locale, so callers pass a different locale for each recipient.
- Body keys for the revoked and replace mails are built from the reason (`body-${reason}`). A new reason value therefore needs a matching translation key.
