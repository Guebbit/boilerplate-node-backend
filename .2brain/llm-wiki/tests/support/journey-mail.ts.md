---
source: tests/support/journey-mail.ts
source_sha256: d5bf88ff4df710efbf2eed12dea5817a39459ddb4e4b0ac300438c36385467e4
context_sha256: 06533d9d8521d8dc3e65bb1dc38f3dbc9c2300a4bb40ed993f0b0cf2bc2e152c
generated_at: 2026-12-25T00:53:01.002648+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/journey-mail.ts

## Purpose
Test helpers for reading the mail a journey (integration test) caused. The `outbox` transport keeps every send in memory, and this file provides the lookup by recipient and template that journeys assert through.

## Key elements
- `useOutboxMail()` — sets `NODE_MAIL_TRANSPORT` to `outbox` via `setEnvironment`. Call it in `beforeEach`, because overrides reset per case.
- `mailsTo(to, template)` — returns every outbox mail of one template sent to one address, oldest first (the filtered outbox is reversed with `toReversed()`).
- `waitForMail(to, template)` — polls with `eventually` until at least one matching mail exists, then returns the newest one. It throws `Error` (`no <template> mail reached <to>`) if none arrives.

## Relationships
- `scenarios/support/doubles/mail-outbox.ts` — supplies `readDemoOutbox` and the `DemoOutboxEmail` type. This file filters that outbox.
- `tests/support/environment.ts` — supplies `setEnvironment`, used to select the outbox transport.
- `tests/support/eventually.ts` — supplies `eventually`, used by `waitForMail` to poll.
- The journey tests (`a-key-outlives-its-owner`, `a-persons-script-uses-a-personal-token`, `an-accounts-whole-security-life`) are neighbors in the graph and sit under `tests/integration/journeys/`. They are the consumers of these helpers.

## Notes
- The outbox is never cleared between steps. A journey can therefore assert "sent exactly once", since a clear would hide a second send.
- Addresses are unique per journey, so mail from other cases in the same process never matches.
- Don't call `waitForMail` while the clock is frozen, because `eventually` reads the clock for its deadline.
- Polling is needed because signup and reset mail are sent after the response.
