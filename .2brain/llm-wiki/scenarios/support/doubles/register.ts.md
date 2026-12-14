---
source: scenarios/support/doubles/register.ts
source_sha256: 9a463aec665a9ae2f10faa32bc0efb1b5d3ff1624093350eb4cc3d8b74bf2339
context_sha256: 8c16b465be22dcacc41e1984b64ec2c0ebdbf6a3780caaa64ea16dda017da1a6
generated_at: 2026-12-14T07:05:20.220007+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/doubles/register.ts

## Purpose
Puts the test doubles into the registries the application resolves from, giving one list of what a dev, demo or test process fakes. It lives outside `src/`, so production never imports it. It is kept light, loading only the registries, because its callers run before the application is built, before a test's `jest.mock` is hoisted and before any request.

## Key elements
- `registerDoubles(): void` is the only export. It does three things:
  - Calls `registerModuleDoubles()` from `./modules.generated`.
  - Registers `logMailTransport` under the name `'log'`.
  - Registers `outboxMailTransport` under the name `'outbox'`.
- It can be called more than once, because a registry entry is replaced rather than duplicated.

## Relationships
- `scenarios/support/development-doubles.ts` calls it before the app serves (dev and demo processes).
- `tests/support/setup.ts` calls it once per jest test file.
- `tests/unit/scenarios/doubles-registry.test.ts` is the unit test for the registry.
- `src/infrastructure/adapters/mail-transports.ts` supplies `registerMailTransport`, the registry this file writes mail transports into. It imports no `nodemailer`.
- `scenarios/support/doubles/mail-log.ts` supplies `logMailTransport`. It loads `nodemailer` on its first send.
- `scenarios/support/doubles/mail-outbox.ts` supplies `outboxMailTransport`.

## Notes
- Do not import heavy modules, such as the payments module, at the top level of this file. That would break both callers, which run before the app is built and before `jest.mock` is hoisted. Doubles that need such a module must load it on their first call instead.
- `registerModuleDoubles` comes from `./modules.generated`, a module whose contents are not shown here.
