---
source: tests/unit/infrastructure/adapters/mailer-templates.test.ts
source_sha256: 60cc530292126adc06c3ae3e22aa4f24a7df5a9c4d865ef34948c0281c29c029
context_sha256: bbb897c59b06a67ba2541c232d2a756475ff5c1d881c4be886d5af5fa9e9f5f7
generated_at: 2026-12-14T09:00:16.550547+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/mailer-templates.test.ts

## Purpose
Guards the email template collection. A wrong template path breaks every templated email without any type error, and a suite that mocks the filesystem cannot catch it. This test registers template directories the way `app.ts` does at boot, then checks that the registry resolves to real files and that those files render. This tier ships no templates of its own, so it uses the fixture collection. It proves the registry, the name rules, and rendering of the shared layouts in every supported locale.

## Key elements
- **Top-level `registerTemplateDirectories(...)`**: registers `enabledModuleDirectories('templates')` plus `FIXTURE_MAIL_DIRECTORY` before any case runs.
- **`describe('the template collection')`**:
  - Asserts `templatesOf('core')` is non-empty.
  - Asserts `FIXTURE_TEMPLATE` resolves via `templateFile` without throwing.
  - Asserts invalid names (`../etc/passwd`, `a/b`, `a\b`, empty string, `.hidden`) throw `not a valid template name`.
  - Asserts `constructor` throws `not a registered template`, so `Object.prototype` keys are not resolved as templates.
- **`contentFor(locale)`**: maps each template name to its `EmailContent`. Currently it holds only `FIXTURE_TEMPLATE` → `fixtureNoticeEmail(locale, 'Ada')`.
- **`throughTheQueue(data)`**: round-trips data through `JSON.stringify`/`JSON.parse`. This mimics the job queue, which drops `undefined` keys.
- **`render(name, locale, content?)`**: calls `ejs.renderFile` on `templateFile(name)` with the queue-cloned data and `root: process.cwd()`. EJS is used directly, so no SMTP transport is involved.
- **`describe('email templates render in every supported locale')`**:
  - Checks that `contentFor('en')` keys equal the collected template names, so a new template cannot arrive without locale coverage.
  - Checks that each builder's `template` equals its map key.
  - Uses `it.each` over every `listSupportedLocales()` × template pair. It expects `<html lang="${locale}"` and no dotted i18next-key-shaped text between tags.
  - Checks that `en` and `it` renders of the fixture differ.
- **`describe('a name with an apostrophe in a mail')`**: renders `fixtureNoticeEmail('en', "O'Brien")`. It expects the raw name in `content.data.greeting` and exactly one HTML escape (`O&#39;Brien`, never `&amp;#39;`).

## Relationships
- `src/infrastructure/adapters/mailer.ts`: supplies `registerTemplateDirectories`, `templateFile` and the `EmailContent` type that the tests exercise.
- `src/modules.ts`: `enabledModuleDirectories('templates')` supplies the real module template directories. It is imported by relative path.
- `tests/support/fixture-mail.ts`: provides `FIXTURE_MAIL_DIRECTORY`, `FIXTURE_TEMPLATE` and the `fixtureNoticeEmail` builder.
- `tests/support/mailer-templates.ts`: provides `templatesOf`, used to list collected template names.
- `src/infrastructure/i18n/index.ts`: provides `listSupportedLocales()`, which drives the per-locale cases.
- `src/infrastructure/adapters/template-registry.ts` and `src/infrastructure/i18n/catalog.ts`: not imported directly. They appear to sit behind the mailer's name resolution and the dictionaries the render consults, but the file does not show this.

## Notes
- A missing i18next key does not throw. The key itself is returned as the string, so the test detects it by regex (a dotted, space-free identifier in text content).
- No locale scope is set. Builders take the language as an argument, matching the production sequence.
- `root: process.cwd()` is required because the templates' `/shared/templates/layouts/...` includes are root-relative. This matches `sendTemplatedEmail`.
- Escaping rule: the template escapes names once. i18next must not escape them beforehand.
- `enqueueEmail` never rejects, so a builder whose `template` differs from its map key would fail silently in the worker. The builder-name test covers this.
- When a module adds a template, `contentFor` must be extended. Otherwise the coverage test fails.
