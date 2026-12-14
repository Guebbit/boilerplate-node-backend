---
source: tests/support/fixture-mail.ts
source_sha256: d554d6d2004dd7d8e39a22e9a748da6ddaf56f25b1014e164f0ece584053262d
context_sha256: 0493b35335c469e2a81a6949ca1b84bc8a8ea4c85cf86b0d99f49030a0aa254d
generated_at: 2026-12-14T08:47:57.858760+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/fixture-mail.ts

## Purpose
A test-only mail template and helpers, since this test tier ships no real templates. It lets the mailer's rules (named fields, transport choice, queue vs. inline, one language per mail) be exercised through a template the tests own. It also shows how a fork's first real template would be proven the same way.

## Key elements
- `FIXTURE_MAIL_DIRECTORY` — path to `fixtures/mail` next to this file, where `fixture.notice.ejs` lives.
- `FIXTURE_TEMPLATE` — the outbox name `'fixture.notice'`, in `<owner>.<mail-name>` form.
- `FIXTURE_DATA` — a complete set of the variables the template interpolates (`locale`, `pageMetaTitle`, `greeting`, `body`, `footer`). A missing variable causes an EJS `ReferenceError`, not a blank line.
- `FIXTURE_BODY_MAXIMUM` — `10`, the number interpolated into the footer copy so the footer is its own distinct string.
- `registerFixtureMail()` — calls `registerTemplateDirectories` with the fixture directory, making the template registered for the rest of the test file.
- `fixtureNoticeEmail(locale, name)` — builds an `EmailContent` with `template`, `subject` and `data`. It resolves the copy with `translator(locale)` from these keys:
  - subject and `pageMetaTitle`: `notes.not-found`
  - body: `notes.cover-missing`
  - footer: `notes.error-body-too-long`, passing `maximum`
  - greeting: the `name` argument

## Relationships
- `src/infrastructure/adapters/mailer.ts` — supplies the `EmailContent` type that `fixtureNoticeEmail` returns. The mailer tests (`mailer-dispatch`, `mailer-message`, `mailer-reply-to`, `mailer-templates`, `mailer-transport`) are neighbors, so they are the likely consumers of this fixture.
- `src/infrastructure/adapters/template-registry.ts` — `registerTemplateDirectories` is called by `registerFixtureMail`.
- `src/infrastructure/i18n/index.ts` — supplies `translator`, used to resolve localized strings. `tests/unit/i18n/email-locale.test.ts` is a neighboring test in the same area.
- `src/infrastructure/i18n/context.ts` — a graph neighbor, but not imported directly here.

## Notes
- The locale is an explicit argument because the template renders later, with no locale store to resolve against.
- Subject, body and footer come from three different dictionary entries, so a swap of two fields shows up in a test.
- `FIXTURE_DATA` is hard-coded English copy and is separate from the output of `fixtureNoticeEmail`.
