---
source: tests/unit/infrastructure/adapters/mailer-transport.test.ts
source_sha256: 9d808777d8abbc798523191e7feef87496fda3cb6c1a38f80c0cb32e7445e306
context_sha256: b7b900031367a945b9a15e8f34d01ea95bf1542d0e1c96891cb8509a89edfd7a
generated_at: 2026-12-14T09:00:35.885580+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/mailer-transport.test.ts

## Purpose
Unit tests for the SMTP transport configuration in `smtp-transport.ts` and for which transport `NODE_MAIL_TRANSPORT` selects in `mail-transports.ts`. The suite normally runs on the `log` double, so the production `smtp` branch is reached only by naming it explicitly, with `nodemailer` mocked so no socket opens. The file exists mainly to pin a security decision: `secure` (implicit TLS) must follow the port, being true only on 465.

## Key elements
- **`createTransportMock`**: a `jest.fn` standing in for `nodemailer.createTransport`. It captures the options object passed in.
- **`transportOptions(environment)`**: helper that clears the mock, calls `resetTransporter()`, applies the environment with `setEnvironment`, and sends a templated email via `sendTemplatedEmail` with the fixture template. Send errors are swallowed. It returns the first `createTransport` call's options. Varying the configuration is therefore "reset plus a send", not `jest.resetModules()` with a dynamic import.
- **`SMTP_ENVIRONMENT`**: the base env (`NODE_MAIL_TRANSPORT=smtp`, `NODE_SMTP_HOST`) shared by the SMTP cases.
- **`registerFixtureMail()`**: called at module scope, because this tier ships no real mail template.
- **Test groups**:
  - Test environment: the `log` double yields `jsonTransport` with file and URL access disabled.
  - File and URL access: `disableFileAccess` and `disableUrlAccess` are true on SMTP.
  - Timeouts: connection, greeting and socket timeouts are all 10,000 ms.
  - TLS follows the port:
    - `secure` is true only on 465 and false on 587, 25 and other ports.
    - With no port set, the default is 587 with `secure` false.
    - `requireTLS` is true on every non-465 port (587, 2525, and 1025 by default) and false on 465.
    - `NODE_SMTP_REQUIRE_TLS=false` turns it off, for a plain-SMTP sink such as Mailpit.
  - Credentials and identity: `auth` is passed through, falls back to `{user:'', pass:''}`, and `name` (EHLO) defaults to `''`.
  - `resolveMailTransport`: honours `log` and `outbox`, and throws `Unknown NODE_MAIL_TRANSPORT: "..." . Allowed: smtp, ...` for unrecognised names instead of falling back to SMTP.
  - `mailDelivers`: a `it.each` table of whether a configuration reaches a person (see Notes).

## Relationships
- **`smtp-transport.ts`**: provides `resetTransporter`, and the lazily built, memoised transporter whose options are asserted.
- **`mailer.ts`**: `sendTemplatedEmail` is the entry point that triggers transport construction.
- **`mail-transports.ts`**: provides `resolveMailTransport` and `mailDelivers`, both tested directly.
- **`config.ts`**: provides `mailConfig`, whose `readIn` method builds the config slice passed to `mailDelivers`.
- **`scenarios/support/doubles/mail-log.ts`** and **`mail-outbox.ts`**: `logMailTransport` and `outboxMailTransport` are the expected results of `resolveMailTransport` for `log` and `outbox`.
- **`tests/support/environment.ts`**: `setEnvironment` and `withoutEnvironmentInThisFile` control the environment variables.
- **`tests/support/fixture-mail.ts`**: `FIXTURE_TEMPLATE` and `registerFixtureMail` supply a stand-in template.

## Notes
- The `secure` and `requireTLS` tests are security-sensitive. The comments explain that `secure: true` on 587 breaks the connection. `secure: false` on 465 would send AUTH credentials over a channel assumed to be encrypted. Without `requireTLS`, an attacker who strips the STARTTLS advertisement could capture credentials.
- Missing SMTP credentials deliberately become empty strings rather than `undefined`, so an unconfigured mailer does not block boot and the failure surfaces at send time.
- `mailDelivers` cases:
  - Smtp needs a non-blank host.
  - `log` is false.
  - `outbox` is true.
  - An unregistered name is false.
  - The transport name is trimmed and case-insensitive.
  - A config slice that fails to parse (for example, a non-numeric `NODE_SMTP_PORT`) is false.
- The `resolveMailTransport` and `mailDelivers` blocks use `withoutEnvironmentInThisFile` so each case starts with `NODE_MAIL_TRANSPORT` and `NODE_SMTP_HOST` unset.
