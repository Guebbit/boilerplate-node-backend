---
source: tests/unit/scenarios/mail-outbox.test.ts
source_sha256: 4b8fc7f73908eda55b8144a3b3dafece7e4801156acb1a9e5f0cc92ba188c675
context_sha256: 69eb23ddf81b716c6cc04389242bf488c4affe18fa44af058c6462085dd61349
generated_at: 2026-12-14T14:03:18.558279+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/mail-outbox.test.ts

## Purpose
Unit tests for the demo profile's `outbox` mail transport (`scenarios/support/doubles/mail-outbox.ts`). The recording matters beyond this repo: the paired frontend's password-reset and verification specs depend on it, and a regression in token extraction fails suites in another repo with an "empty inbox" message.

## Key elements
- `afterEach(clearDemoOutbox)` — isolates each test by emptying the outbox.
- **Ordering/variables test** — `recordDemoEmail` entries are returned by `readDemoOutbox()` newest first. Primitive template variables are rendered as readable `key: value` lines (e.g. `greeting: Hello`, `count: 2`).
- **Locale test** — `locale` comes from the send's own template data (`locale: 'it'`), and is not set (asserted with `toBeUndefined`) when none is supplied.
- **Token extraction tests**:
  - Token is lifted from a link URL's `#token=` fragment when no bare `token` variable exists.
  - A bare `token` variable takes precedence over the link's fragment.
  - Extraction still works when other query parameters (e.g. `?ref=welcome`) precede the fragment.
  - A link with no token (the order confirmation link) yields no `token` (asserted with `toBeUndefined`).
- **Clear test** — `clearDemoOutbox()` leaves `readDemoOutbox()` equal to `[]`, mirroring the per-spec reset the demo router performs.

## Relationships
- Imports `clearDemoOutbox`, `readDemoOutbox` and `recordDemoEmail` from `@scenarios/support/doubles/mail-outbox`, the only module under test. It exercises them directly, with no other collaborators.

## Notes
- `recordDemoEmail` is called as `(message, template, variables)`, where `message` is `{ to, subject }`.
- Token fixtures use realistic link shapes, such as `http://localhost:8080/en/password-reset/confirm#token=<32-hex>`.
