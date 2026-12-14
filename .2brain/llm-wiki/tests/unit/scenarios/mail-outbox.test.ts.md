---
source: tests/unit/scenarios/mail-outbox.test.ts
source_sha256: 4b8fc7f73908eda55b8144a3b3dafece7e4801156acb1a9e5f0cc92ba188c675
context_sha256: 69eb23ddf81b716c6cc04389242bf488c4affe18fa44af058c6462085dd61349
generated_at: 2026-12-14T09:18:15.489967+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/mail-outbox.test.ts

## Purpose
Unit tests for the demo profile's `outbox` mail transport double. They check that recorded emails are stored and read back correctly. They also check that the `token` field is extracted from template link URLs. The paired frontend's password-reset and verification specs depend on that token, and a regression here would surface as failures in another repo with an "empty inbox" message.

## Key elements
- `afterEach` hook: calls `clearDemoOutbox()` so each test starts with an empty outbox.
- Ordering and variables test: emails are read back newest first. Primitive template variables become readable `key: value` lines (e.g. `greeting: Hello`, `count: 2`).
- Locale test: `locale` is taken from the send's own data (`locale: 'it'`). The test asserts `toBeUndefined()` for `locale` when the send carries none.
- Token extraction tests:
  - The token is lifted from a `linkUrl`'s `#token=` fragment when no bare `token` variable exists.
  - A bare `token` variable takes precedence over the link.
  - The token is still found when the link has other query parameters before the fragment (`?ref=welcome#token=abc123`).
  - A link without a token, such as the order confirmation link, is asserted with `toBeUndefined()` for `token`.
- Clear test: `clearDemoOutbox()` makes `readDemoOutbox()` return `[]`. This mirrors the per-spec reset the demo router performs.

## Relationships
- Imports `clearDemoOutbox`, `readDemoOutbox` and `recordDemoEmail` from `@scenarios/support/doubles/mail-outbox` (`scenarios/support/doubles/mail-outbox.ts`). That module is the only unit under test.
- `recordDemoEmail` takes `({ to, subject }, template, variables)`.
- Each entry returned by `readDemoOutbox()` exposes `to`, `template`, `lines`, `locale` and `token`.

## Notes
- The `token` is extracted by the double itself, so the paired frontend repo's suites rely on that logic.
- The tests use real-looking token values (32-character hex strings) and `localhost:8080` link URLs as fixtures.
