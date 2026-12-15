---
source: scenarios/support/doubles/mail-outbox.ts
source_sha256: 78beaff0e92e47bf8c02f23f0329505bde1cf975985092648f8c0ce27b10a477
context_sha256: 6b6e7aae994f74b719a08ef03bd59f7b19c83db2eaa8213754522c988068c150
generated_at: 2026-12-14T09:53:53.377919+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/doubles/mail-outbox.ts

## Purpose
A test double for the mail transport, never shipped. Instead of sending email, the `outbox` transport keeps every message in an in-process array so the demo's `GET /__test/emails` endpoint and tests can read it back (for example, to extract a password-reset token). It stores the template name and data, not rendered HTML.

## Key elements
- `DemoOutboxEmail`: the shape of one recorded send. Fields are `to`, `subject`, `template`, optional `token`, optional `locale`, and `lines` (the primitive template variables as `key: value` strings).
- `recordDemoEmail(request, templateName, data)`: builds a `DemoOutboxEmail` and prepends it to the outbox, so the newest comes first.
  - `token` is `data.token` when that is a string. Otherwise it is lifted from the `#token=` fragment of `data.linkUrl` and URL-decoded.
  - `locale` comes from `data.locale`.
  - `lines` includes only string and number variables.
  - `subject` falls back to `''`.
- `readDemoOutbox()`: returns a copy of the current outbox.
- `clearDemoOutbox()`: empties the outbox, intended to be called between e2e specs.
- `outboxMailTransport`: a `MailTransportAdapter` whose `delivers()` always returns `true`. Its `send()` records the mail via `recordDemoEmail` and resolves with `undefined`.

## Relationships
- Implements the `MailTransportAdapter` interface from `src/infrastructure/adapters/mail-transports.ts`.
- Uses `EmailJobPayload` from `src/types/index.ts` (via `@types`) for the request type.
- Registered by `scenarios/support/doubles/register.ts`, as the module header states.
- The header names the demo's `GET /__test/emails` endpoint as a reader. `scenarios/support/demo.ts` and `tests/support/journey-mail.ts` are graph neighbors and are likely consumers, but this file does not show how they use it.
- Covered by `tests/unit/scenarios/mail-outbox.test.ts`. `tests/unit/infrastructure/adapters/mailer-transport.test.ts` is also a neighbor.

## Notes
- The outbox is module-level state. It is not persisted, so a process restart clears it.
- `delivers: () => true` is deliberate. A second factor that mails a code counts as available when a person can read the mail, and the outbox lets them.
- Specs are expected to assert on the template name and data, not on HTML, because nothing is rendered.
- A non-string `to` is stringified before recording, according to the `DemoOutboxEmail.to` doc comment.
