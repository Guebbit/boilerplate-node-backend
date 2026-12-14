---
source: scenarios/support/doubles/mail-outbox.ts
source_sha256: 78beaff0e92e47bf8c02f23f0329505bde1cf975985092648f8c0ce27b10a477
context_sha256: bb970a24da7f884f56373abf2ddd05c702c7224e8a8e43f362d4734c1dfb4716
generated_at: 2026-12-14T07:05:12.054987+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/doubles/mail-outbox.ts

## Purpose
An in-memory `outbox` mail transport used as a test double (never shipped). Instead of sending email, it records each send so the demo's `GET /__test/emails` endpoint and tests can read it back, for example to extract a password-reset token. It renders no HTML: the suite asserts on the template name and the data. It reports that it `delivers`, so flows that depend on a mailed second factor count as available.

## Key elements
- `DemoOutboxEmail`: the recorded shape, with these fields:
  - `to`
  - `subject`
  - `template`
  - optional `token`
  - optional `locale`
  - `lines`, a list of `key: value` strings for every string or number template variable
- `recordDemoEmail(request, templateName, data)`: builds an entry and puts it at the front of the outbox (newest first).
  - `token` comes from `data.token` if it is a string. Otherwise it comes from a `#token=` fragment in `data.linkUrl`, URI-decoded.
  - `locale` comes from `data.locale`.
  - `subject` defaults to `''`.
- `readDemoOutbox()`: returns a copy of the recorded emails.
- `clearDemoOutbox()`: empties the outbox, intended for use between e2e specs.
- `outboxMailTransport`: a `MailTransportAdapter` whose `delivers()` always returns `true`. Its `send()` records the mail and resolves with `undefined`.

## Relationships
- Implements `MailTransportAdapter` from `src/infrastructure/adapters/mail-transports.ts`.
- Takes `EmailJobPayload['request']` from `src/types/index.ts` (imported as `@types`).
- Is registered as a transport by `scenarios/support/doubles/register.ts`.
- The demo (`scenarios/support/demo.ts`) is the likely consumer behind the `/__test/emails` reader described in the module doc. That wiring is not visible in this file.
- Covered by `tests/unit/scenarios/mail-outbox.test.ts`. `tests/unit/infrastructure/adapters/mailer-transport.test.ts` is related through the transport adapter.

## Notes
- The outbox is a module-level array. It is per-process and is cleared on restart.
- `readDemoOutbox` returns a shallow copy of the array, so callers cannot change the live list. The entry objects are shared.
- A non-string `to` is described as stringified before recording, but the code here assigns `request.to` directly.
