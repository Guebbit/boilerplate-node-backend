---
source: scenarios/support/doubles/register.ts
source_sha256: f44e8d6102cb5edd19c3729f257675375998ce453a3dd54e65b5ddf8ee63de0d
context_sha256: f0a8d2c4f9a3db4e944887bc31a3a4dc339ce5351e55dac908ba71800cd11342
generated_at: 2026-12-14T09:54:01.739091+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/doubles/register.ts

## Purpose
Registers the test doubles into the registries the application resolves from, giving one list of what a dev, demo or test process fakes. It lives outside `src/`, so production never imports it.

## Key elements
- `registerDoubles(): void` — the only export. It calls, in order:
  - `registerModuleDoubles()` (from `./modules.generated`)
  - `registerMailTransport('log', logMailTransport)`
  - `registerMailTransport('outbox', outboxMailTransport)`
  - `registerWebhookSinkExemption()`

  It is safe to call more than once, because a registry entry is replaced rather than duplicated.

## Relationships
- `scenarios/support/development-doubles.ts` calls it before the app serves.
- `tests/support/setup.ts` calls it once per jest test file.
- `tests/unit/scenarios/doubles-registry.test.ts` is the related unit test for the registry.
- `src/infrastructure/adapters/mail-transports.ts` provides `registerMailTransport`, which this file uses to register the `log` and `outbox` transports.
- `scenarios/support/doubles/mail-log.ts` supplies `logMailTransport`.
- `scenarios/support/doubles/mail-outbox.ts` supplies `outboxMailTransport`.
- `scenarios/support/doubles/webhook-sink.ts` supplies `registerWebhookSinkExemption`.

## Notes
- The file is deliberately light. It loads only the registries: `mail-transports` imports no `nodemailer`, and the log double loads it on its first send.
- Both callers run before the application is built, which is before a test's `jest.mock` is hoisted and before any request. A double that imported the payments module here would break both. Doubles that need that module must load it on their first call instead.
- `registerModuleDoubles` is imported from `./modules.generated`, a generated file whose contents are not visible here.
