---
source: tests/unit/infrastructure/adapters/mailer-transport.test.ts
source_sha256: ce5baee19329c06f9e748dc109259327e8c7428f1dd47e03688e5b485072def2
context_sha256: 67bb0679bea6b94759bd7c15112f2424e2234ce06cb5433f902541f206645f3e
generated_at: 2026-12-14T13:42:48.032875+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/mailer-transport.test.ts

## Purpose
Unit tests for the SMTP transport configuration (`smtp-transport.ts`) and for how `NODE_MAIL_TRANSPORT` selects a transport (`mail-transports.ts`). The suite normally runs on the `log` double, so this file names the `smtp` branch explicitly and mocks `nodemailer` so the options passed to `createTransport` can be inspected without opening a socket. Its main concern is the TLS rule `secure: process.env.NODE_SMTP_PORT === '465'`, which the file treats as a security decision, not just a setting.

## Key elements
- **`createTransportMock` / `jest.mock('nodemailer')`**: captures the options handed to `createTransport` and returns a stub with `sendMail`.
- **`transportOptions(environment)`**: helper that clears the mock, calls `resetTransporter()`, applies the environment with `setEnvironment`, sends a throwaway templated email (`account.reset-confirm`) via `sendTemplatedEmail`, swallows any error, and returns the first `createTransport` options. The transport is built lazily and memoised, so a reset plus a send replaces the old `jest.resetModules()` and dynamic `import()` approach.
- **`SMTP_ENVIRONMENT`**: base env (`NODE_MAIL_TRANSPORT: 'smtp'`, `NODE_SMTP_HOST`) used by the SMTP cases.
- **Test groups for the SMTP options:**
  - Log double: the `log` transport yields `jsonTransport: true` with file and URL access disabled.
  - File and URL access: `disableFileAccess` and `disableUrlAccess` are true.
  - Timeouts: connection, greeting and socket timeouts are all 10,000 ms.
  - TLS mode by port:
    - 465 gives `secure: true` and `requireTLS: false`.
    - 587 gives `secure: false` and `requireTLS: true`.
    - Other ports, such as 2525 and 25, also get `secure: false`, and `requireTLS: true` where tested (2525).
    - Port 1025 gets `requireTLS: true` by default. `NODE_SMTP_REQUIRE_TLS: 'false'` turns it off, for sinks such as Mailpit.
    - An unset port defaults to 587 with `secure: false`.
  - Credentials and identity: `auth` passes `NODE_SMTP_USER` and `NODE_SMTP_PASS` through, or falls back to `{ user: '', pass: '' }`. `name` (EHLO) falls back to `''`.
- **`describe('resolveMailTransport')`**: `mailDelivers` is true only once a host is named. `log` and `outbox` resolve to `logMailTransport` and `outboxMailTransport` (`it.each`). An unknown name throws `Unknown NODE_MAIL_TRANSPORT: "carrier-pigeon". Allowed: smtp, ...`.
- **`describe('mailDelivers')`**: table-driven cases:
  - `smtp` needs a non-blank host, and an unset transport defaults to `smtp`.
  - `log` and unregistered names give false.
  - `outbox` gives true.
  - Transport names are trimmed and case-insensitive.
  - A config slice that fails to parse gives false.
  - `mailDelivers(undefined)` gives false.
  - The last visible test, "reads the live slice when asked of it", is cut off in the source I was given.

## Relationships
- **`src/infrastructure/adapters/mailer.ts`**: `sendTemplatedEmail` is called to force lazy transport construction.
- **`src/infrastructure/adapters/smtp-transport.ts`**: `resetTransporter` clears the memoised transport between cases. The tests verify the options this module builds.
- **`src/infrastructure/adapters/mail-transports.ts`**: provides `resolveMailTransport` and `mailDelivers`, which are tested directly.
- **`src/infrastructure/adapters/config.ts`**: exports `mailConfig`, whose `readIn(env)` builds the mail config slice from a supplied environment for the `mailDelivers` cases.
- **`scenarios/support/doubles/mail-log.ts`** and **`mail-outbox.ts`**: supply `logMailTransport` and `outboxMailTransport`, the expected results for `log` and `outbox`.
- **`tests/support/environment.ts`** (imported as `@tests/environment`): `setEnvironment` sets env vars. `withoutEnvironmentInThisFile` clears the listed variables so each case starts with the deployment saying nothing.

## Notes
- The file starts with a `// requires-module: account` marker.
- Getting `secure` wrong has two failure modes. `true` on 587 cannot connect. `false` on 465 sends SMTP AUTH credentials over a channel assumed to be encrypted. The `requireTLS` tests guard against an attacker stripping STARTTLS.
- Empty-string credentials and EHLO name are deliberate. Email is not a hard startup dependency, so a missing config surfaces at send time instead of blocking boot. An `undefined` name would also be sent as the string "undefined".
- The default port is 587 rather than 465, because defaulting to 465 would silently break deployments that never set the variable.
