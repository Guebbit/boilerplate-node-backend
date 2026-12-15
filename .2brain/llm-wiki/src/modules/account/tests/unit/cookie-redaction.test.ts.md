---
source: src/modules/account/tests/unit/cookie-redaction.test.ts
source_sha256: 7e4505e733785ee30a45811454d83e5250b35ddf583f0fdc108dfc746a8b9a62
context_sha256: d7762dbd6bbf8f62f813f3ec9baa0597b3773da5b811b36632daa4be31f4face
generated_at: 2026-12-14T11:38:42.373798+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/cookie-redaction.test.ts

## Purpose
A unit test that checks every cookie the account module declares as `secret` in its own `cookies.yaml` is scrubbed from log output. It guards against a secret cookie being added to the module without the logger's redaction covering it. The shared case file only names the session cookie, so this test covers the account module's own cookies.

## Key elements
- `CookieRow` (interface): the part of a `cookies.yaml` row the test reads, `name` (wire name) and `secret` (whether the log scrubber hides the value).
- `ownRows`: the `cookies` map parsed at load time from the module's `cookies.yaml`, keyed by id. It is read with `readFileSync` and `yaml`'s `parse`, from two directories above the test's `__dirname`.
- Inventory test: asserts there is at least one secret row. It also asserts that `cookieData` from `@infrastructure/http/cookies.generated` has a matching `name` for every row id in the module's YAML.
- Redaction test (`it.each` over secret rows): passes `{ [name]: 'a-secret-value' }` to `redactSensitiveFields` and asserts the returned value for that name is not the original string.

## Relationships
- `src/infrastructure/adapters/logger.ts`: provides `redactSensitiveFields`, the function under test. The test only checks that the value changes, not what it is replaced with.

## Notes
- The tests are data-driven, so a new `secret: true` row in `cookies.yaml` gets a redaction test automatically.
- The `secrets.length > 0` assertion fails if the module has no secret rows, which keeps the `it.each` from silently running zero cases.
- The test uses the Jest/Vitest-style globals `describe`, `it` and `expect`, and imports none of them.
