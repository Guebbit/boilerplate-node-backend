---
source: tests/support/journey-mail.ts
source_sha256: d5bf88ff4df710efbf2eed12dea5817a39459ddb4e4b0ac300438c36385467e4
context_sha256: 38f78589c8300b96e0ca7a01066bc08e093a3140cc51bdcc1a04290d774794ff
generated_at: 2026-12-29T06:44:03.012729+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/journey-mail.ts

## Purpose
Test helper for reading the mail a journey (integration) test caused. The `outbox` mail transport keeps every send in memory, and this file provides the lookup by recipient and template that journeys assert through.

## Key elements
- `useOutboxMail()` — sets `NODE_MAIL_TRANSPORT` to `'outbox'` through `setEnvironment`. Call it in `beforeEach`, because overrides reset per case.
- `mailsTo(to, template)` — returns every `DemoOutboxEmail` sent to one address with one template (for example `orders.order-confirm`), oldest first. It filters `readDemoOutbox()` and then calls `toReversed()`.
- `waitForMail(to, template)` — polls with `eventually` until at least one matching mail exists, then returns the newest one. It throws `Error("no <template> mail reached <to>")` if none is found.

## Relationships
- Imports `readDemoOutbox` and the `DemoOutboxEmail` type from `@scenarios/support/doubles/mail-outbox`, the in-memory outbox double.
- Uses `setEnvironment` from `./environment` to switch the mail transport.
- Uses `eventually` from `./eventually` to poll for mail that arrives after the response.
- The journey tests `a-key-outlives-its-owner`, `a-persons-script-uses-a-personal-token`, `an-accounts-whole-security-life` and `an-address-nobody-confirmed` are its neighbors in the dependency graph.

## Notes
- It never clears the outbox between steps. A journey can therefore assert "sent exactly once", because a clear would hide a second send. Addresses are unique per journey, so mail from other cases in the same process never matches.
- Signup and reset mail are sent after the response, so use `waitForMail` for them rather than a single read with `mailsTo`.
- Don't call `waitForMail` while the clock is frozen. `eventually` reads the clock for its deadline.
- The file defines `mailsTo` as oldest-first. `waitForMail` takes the last element with `.at(-1)`, which is the newest.
