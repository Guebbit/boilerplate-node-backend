---
source: src/modules/users/config.ts
source_sha256: 36eef3eea357c0a110dc08ad43a20fa21f6cb1caa3d47eec3b3e1e6500b224b7
context_sha256: 069456768e362cf620a75b6d302c868c9c2d5d17930a35798f5b92fe4291778f
generated_at: 2026-12-14T12:16:14.116396+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/config.ts

## Purpose
Defines the `users` module's configuration: the key its personal (PII) fields are encrypted under, and the privacy-notice link that other modules' mails carry into the paired frontend. The requirement that the encryption key be set lives here rather than in the security adapter, so removing the module removes the requirement.

## Key elements
- `usersConfig`: built with `defineConfig({ name: 'users', ... })`. Its shape has two env fields:
  - `NODE_PII_ENCRYPTION_KEY`: `PII_ENCRYPTION_KEY_FIELD` wrapped with `withPresence`. It requires `minLength: 16` and `minBytes: 32`, and rejects the placeholder `'your-pii-encryption-key-here'`.
  - `NODE_FRONTEND_LINK_PRIVACY`: a `text` field whose default is the `privacy` row from `LINKS`.
- `privacyFrontendLink(locale)`: returns `frontendLink(usersConfig().NODE_FRONTEND_LINK_PRIVACY, locale)`, a link into the frontend's privacy notice in the given language.
- `LINKS` (module-private): `ownLinkRows('links', { privacy: linkTemplate })`. It reads the privacy row that `site` declares. A missing or misspelt row stops the boot.

## Relationships
- `src/infrastructure/config/define.ts` and `src/infrastructure/config/fields.ts` provide `defineConfig`, `text` and `withPresence`.
- `src/infrastructure/http/frontend-link.ts` provides `frontendLink`, `linkTemplate` and `ownLinkRows`, which build and resolve the privacy link.
- `src/infrastructure/security/config.ts` provides `PII_ENCRYPTION_KEY_FIELD`. That adapter only checks the shape of the key. This file adds the "must be set" rule.
- The neighbor list includes `src/modules/account/emails.ts` and its unit test. Based on the module docs, account mails are the likely consumers of the privacy link, but this file doesn't show how they use it.
- The neighbor list also includes `src/modules/users/module.ts` and `src/modules/users/services/index.ts`, so the config likely feeds the users module and its services. This file doesn't show the details.
- `src/infrastructure/config/shared-rules/frontend-links.ts` is a neighbor. This file doesn't show how it relates.

## Notes
- The key is enforced because a value encrypted under the shipped placeholder can be recovered by anyone who has read the repository. This is the same failure shape that `NODE_TOTP_ENCRYPTION_KEY` guards against.
- `addresses` (`tier:shop`) encrypts under the same key. Every tier that has `addresses` also has `users`, so requiring the key here covers both.
