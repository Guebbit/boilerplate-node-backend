---
source: tests/support/journey-mail.ts
source_sha256: d5bf88ff4df710efbf2eed12dea5817a39459ddb4e4b0ac300438c36385467e4
context_sha256: bb2e6f22b2ee3a14925fa2c9481c46dbc3e7bc5190adb3cca885760350826f0e
generated_at: 2026-12-14T13:27:36.981110+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/journey-mail.ts

## Purpose
Test helper for reading the mail a journey test caused. The `outbox` mail transport keeps every send in memory, and this file provides the lookup by recipient and template that journey tests assert through.

## Key elements
- `useOutboxMail()` — sets `NODE_MAIL_TRANSPORT` to `outbox` through `setEnvironment`, so the case's mail goes to the in-memory outbox. Meant for `beforeEach`, since overrides reset per case.
- `mailsTo(to, template)` — returns every outbox mail of one template sent to one address, oldest first. It filters `readDemoOutbox()` and reverses the result.
- `waitForMail(to, template)` — polls with `eventually` until at least one matching mail exists, then returns the newest. It throws `Error("no <template> mail reached <to>")` if none is found.

## Relationships
- `scenarios/support/doubles/mail-outbox.ts` — supplies `readDemoOutbox` and the `DemoOutboxEmail` type that this file filters and returns.
- `tests/support/environment.ts` — supplies `setEnvironment`, used to select the outbox transport.
- `tests/support/eventually.ts` — supplies `eventually`, used by `waitForMail` to poll.
- `tests/integration/journeys/an-accounts-whole-security-life.test.ts` — a journey test in the same neighborhood that asserts on mail through these helpers.

## Notes
- The outbox is never cleared between steps. A journey can therefore assert "sent exactly once", and a clear would hide a second send.
- Addresses are unique per journey, so mail from other cases in the same process never matches.
- Signup and reset mail is sent after the response, so use `waitForMail` for it instead of reading once with `mailsTo`.
- Do not call `waitForMail` while the clock is frozen. `eventually` reads the clock for its deadline.
