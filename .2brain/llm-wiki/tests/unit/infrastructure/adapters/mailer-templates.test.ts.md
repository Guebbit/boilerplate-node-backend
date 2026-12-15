---
source: tests/unit/infrastructure/adapters/mailer-templates.test.ts
source_sha256: bd50a435547a45a7e9f4b59b1c83a7b6b01924b0ddad8ac0a828f0c160f78e0a
context_sha256: a58e0cc52527b6bf30f73614798d454abeb661907bc02d80853a1e491312ed01
generated_at: 2026-12-14T13:42:25.846477+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/mailer-templates.test.ts

## Purpose
Unit tests that guard the email template collection. They register every enabled module's `templates/` directory the same way `app.ts` does at boot. They then check that template names resolve to real files and that every template renders in every supported locale. A wrong template path or a missing translation key throws no error and fails no type check, so these tests exist to catch both before an email is delivered.

## Key elements
- **Top-level `registerTemplateDirectories(enabledModuleDirectories('templates'))`**: builds the real collection that all cases run against.
- **`describe('the template collection')`**:
  - checks that at least one `core` template exists;
  - checks that five named templates resolve with `templateFile`;
  - checks that unsafe names (`../etc/passwd`, `a/b`, `a\b`, empty, `.hidden`) throw "not a valid template name";
  - checks that `constructor` throws "not a registered template", so `Object.prototype` keys are not treated as templates.
- **`contentFor(locale)`**: maps each template name to the `EmailContent` produced by its builder from `@modules/account/emails` and `@modules/api-keys/emails`, using fixed sample arguments.
- **`throughTheQueue(data)`**: round-trips the data through JSON, so keys set to `undefined` vanish as they do in the real queue.
- **`render(name, locale, content?)`**: calls `ejs.renderFile` directly on `templateFile(name)`, with `root: process.cwd()`. It does not use nodemailer or SMTP.
- **`describe('email templates render in every supported locale')`**:
  - asserts that the `contentFor` keys equal `templatesOf('core')`, so a new template can't ship without coverage;
  - asserts that each builder's `template` field equals its map key;
  - runs `it.each` over every (template, locale) pair from `listSupportedLocales()`. It expects `<html lang="…">` and no dotted i18next-style key in text nodes (matched by a regex);
  - asserts that `reset-confirm` renders differently in `en` and `it`.
- **`describe('a name with an apostrophe in a mail')`**: asserts that `O'Brien` reaches the template unescaped in `content.data.greeting`. It also asserts the HTML contains `O&#39;Brien` and never `&amp;#39;`, so the name is escaped exactly once.

## Relationships
- `src/infrastructure/adapters/mailer.ts`: supplies `registerTemplateDirectories`, `templateFile` and the `EmailContent` type.
- `src/infrastructure/adapters/template-registry.ts`: a neighbor in the graph. The test only reaches it indirectly, through the mailer's template registration and lookup.
- `src/modules.ts`: `enabledModuleDirectories('templates')` returns the template directories for the enabled modules.
- `src/modules/account/emails.ts` and `src/modules/api-keys/emails.ts`: the email builders under test, which hold the translated copy.
- `src/infrastructure/i18n/index.ts`: `listSupportedLocales()` drives the locale matrix. `catalog.ts` holds the dictionaries that the rendered copy is drawn from.
- `tests/support/mailer-templates.ts`: `templatesOf('core')` lists the collected template names.

## Notes
- The apostrophe test pins a two-step escaping contract: i18next must not escape the name, and the template escapes it once.
- The unresolved-key regex only matches dotted identifiers with at least three segments and no spaces, inside text nodes.
- `root: process.cwd()` matches production (`sendTemplatedEmail`), because template layout includes are root-relative.
- The builder `template` field is checked separately because `enqueueEmail` never rejects, so a mismatch would fail silently in the worker.
- Each new template needs an entry in `contentFor`, or the coverage test fails.
