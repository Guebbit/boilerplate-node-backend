---
source: src/modules/personal-tokens/emails.ts
source_sha256: 899240a9199cee1611b4466cd3af6b1f79fbca217ca352787ee10b360e16a025
context_sha256: d8aafc161490a7859ad29e410691efc86369833075d2843e8c397f845705d0ec
generated_at: 2026-12-25T00:27:26.479696+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/emails.ts

## Purpose
Builds the finished email content for the personal-tokens module. Locale is passed in as an argument and each function returns resolved strings, so templates only interpolate. All three mails go to the token's owner. Revoking your own token sends no mail.

## Key elements
- `TokensRevokedReason`: type alias of `SessionsRevokedReason` from `@modules/account`. It names why a person's tokens were revoked wholesale, which is because their sessions were ended.
- `personalTokenCreatedEmail(locale, tokenName, credential, expires)`: sent when a token is created. The body interpolates the token name, the public display id (`credential`) and the pre-formatted expiry. It carries no secret and no acting link.
- `personalTokensRevokedEmail(locale, reason, tokens)`: sent when the owner's tokens are revoked wholesale. The body key is chosen by reason (`body-${reason}`). `tokens` (label and display id strings) are joined with `", "` into `list`.
- `personalTokenRevokedByStaffEmail(locale, token, revoker)`: sent when staff revoke one token. The body names the token and the revoking username.

Each function returns an `EmailContent` with a `template` (`personal-tokens.created`, `personal-tokens.revoked` or `personal-tokens.revoked-by-staff`), a translated `subject`, and a `data` object. `data` holds `locale`, `pageMetaTitle`, `greeting`, `body`, `advice` and `footer`. The revoked variant also adds `list`. `footer` always uses the shared `email.footer` key.

## Relationships
- `src/infrastructure/adapters/mailer.ts`: supplies the `EmailContent` return type. Its templates are covered by `tests/unit/infrastructure/adapters/mailer-templates.test.ts`.
- `src/infrastructure/i18n/index.ts`: supplies `translator(locale)`, which resolves every string.
- `src/modules/account/index.ts` and `src/modules/account/domain/revocation.ts`: `index.ts` is the import path for `SessionsRevokedReason`, which `TokensRevokedReason` aliases. The same "language is an argument" rule applies as in `@modules/account/emails`.
- `src/modules/personal-tokens/services/personal-tokens.ts` and `src/modules/personal-tokens/index.ts`: the service layer and the module's public surface sit alongside this file in the module graph. This file does not import either.
- `src/modules/personal-tokens/tests/unit/emails.test.ts`: unit tests for this file.

## Notes
- The functions are pure and do no sending. A caller must pass the recipient's own locale and any already-formatted values, such as the expiry string.
- The revoked body translation keys are built dynamically from the reason, so each `SessionsRevokedReason` value needs a matching `personal-tokens.email-revoked.body-<reason>` key.
- The module docs are at `docs/modules/personal-tokens.md#mails`.
