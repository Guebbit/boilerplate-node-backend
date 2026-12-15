---
source: src/modules/api-keys/emails.ts
source_sha256: f982311600946a81c97e6db8ad8f95e36d36843b58b0ad43186f238b86e944e5
context_sha256: 0fa59fa9480c8b517205239c7bc4e0ed8f5d57ebf8a3ea2491e019ecb6d97098
generated_at: 2026-12-14T11:45:08.377412+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/emails.ts

## Purpose
Holds the copy for every email the api-keys module sends, resolved into finished strings. It follows the same rule as `@modules/account/emails`: language is an argument, the output is finished text, and the template only interpolates. There are two mails. One goes to the person who just minted a credential. The other goes when their credentials were revoked wholesale, either because the account may be compromised or because a staff member's last authenticator app was removed.

## Key elements
- `KeysRevokedReason` is a type: `SessionsRevokedReason` (from `@modules/account`) or `'authenticator-removed'`.
- `apiKeyMintedEmail(locale, keyName, credential, expires)` builds an `EmailContent` for the `api-keys.minted` template.
  - It is sent when a credential is created. A stolen session that mints a key would otherwise be silent, and the key outlives the session.
  - It carries no secret and no acting link. `credential` is the public display id, and `expires` arrives already formatted.
  - Its data has `locale`, `pageMetaTitle`, `greeting`, `body` (interpolating name, credential and expires), `advice` and `footer`.
- `apiKeysRevokedEmail(locale, reason, credentials)` builds an `EmailContent` for the `api-keys.revoked` template.
  - The body is chosen by reason, using the key `api-keys.email-revoked.body-${reason}`.
  - `list` is the credential lines joined with `, `. Each line is a label plus its public display id.

## Relationships
- `src/infrastructure/adapters/mailer.ts` supplies the `EmailContent` type. The `template` names must match the mailer's templates, which `tests/unit/infrastructure/adapters/mailer-templates.test.ts` likely covers.
- `src/infrastructure/i18n/index.ts` supplies `translator(locale)`, which every string is resolved through. `src/infrastructure/i18n/context.ts` is a neighbor but is not imported directly here.
- `src/modules/account/index.ts` supplies the `SessionsRevokedReason` type. `src/modules/account/domain/revocation.ts` is a related neighbor.
- `src/modules/api-keys/services/api-keys.ts` and `src/modules/api-keys/index.ts` are neighbors in the graph. This file only exports builders and does not send anything itself.
- `src/modules/api-keys/tests/unit/emails.test.ts` is the unit test for this file.

## Notes
- The body translation key is built dynamically from `reason`, so each `KeysRevokedReason` value needs a matching `body-<reason>` entry in the locale files.
- Both builders pull the footer from the shared `email.footer` key.
