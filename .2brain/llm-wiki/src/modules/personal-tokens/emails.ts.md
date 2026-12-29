---
source: src/modules/personal-tokens/emails.ts
source_sha256: b5b958fc8e3c5073ab5d5925a97d5e6207ba77da400ddc4c53bbf73b44d886b7
context_sha256: a273ea6c14b5ef253f77cae51c197d6ce8265a119e999f5f7fd422042b47a3dc
generated_at: 2026-12-29T06:32:37.918648+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/emails.ts

## Purpose
Builds the content of every email the personal-tokens module sends, as finished, localized strings. Language is an argument, and the output is final text: templates only interpolate. All three mails go to the token's owner, and each links to the owner's tokens page.

## Key elements
- `TokensRevokedReason`: type alias of `SessionsRevokedReason` from the account module. It records why a person's tokens were revoked wholesale, which is that their sessions were ended.
- `personalTokenCreatedEmail(locale, tokenName, credential, expires)`: tells the owner a token was created. It uses template `personal-tokens.created`. The body includes the token name, the public display id (`credential`) and the pre-formatted expiry. It never carries the secret.
- `personalTokensRevokedEmail(locale, reason, tokens)`: sent when the owner's tokens were revoked wholesale. It uses template `personal-tokens.revoked`. The body key is `personal-tokens.email-revoked.body-${reason}`, and `tokens` is joined with `", "` into `list`.
- `personalTokenRevokedByStaffEmail(locale, token, revoker)`: sent when staff revoke one token. It uses template `personal-tokens.revoked-by-staff`. The body names the token and the revoker's username.

Each function returns an `EmailContent`: `template`, `subject`, and `data`. The `data` object holds `locale`, `pageMetaTitle`, `greeting`, `body`, `advice`, `linkUrl`, `linkLabel` and `footer`. The revoked mail also adds `list`.

## Relationships
- `src/infrastructure/adapters/mailer.ts`: supplies the `EmailContent` type that these functions return. The mailer-templates test (`tests/unit/infrastructure/adapters/mailer-templates.test.ts`) is a related consumer on the template side.
- `src/infrastructure/i18n/index.ts`: supplies `translator(locale)`, which resolves every subject and text key. `src/infrastructure/i18n/context.ts` is a neighbor in the same area.
- `src/modules/account/index.ts` and `src/modules/account/domain/revocation.ts`: `SessionsRevokedReason` is imported from the account module.
- `src/modules/personal-tokens/config.ts`: `personalTokensLink(locale)` produces `linkUrl`.
- `src/modules/personal-tokens/index.ts` and `src/modules/personal-tokens/services/personal-tokens.ts`: neighbors in the same module, in the dependency graph. The file itself shows no code that calls into them.
- `src/modules/personal-tokens/tests/unit/emails.test.ts`: unit tests for this file.

## Notes
- Per the module doc, revoking your own token sends no mail. This file only builds content and decides nothing about sending.
- The created mail exists because a stolen session could create a token silently, and the token outlives the session.
- Translation keys are shared across the three mails for `personal-tokens.email-link-label` and `email.footer`.
- The revoked-body key is built dynamically from `reason`. A new `SessionsRevokedReason` value therefore needs a matching `body-<reason>` translation.
- The module header points to `docs/modules/personal-tokens.md#mails`.
