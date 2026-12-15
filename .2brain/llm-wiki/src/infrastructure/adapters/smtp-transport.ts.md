---
source: src/infrastructure/adapters/smtp-transport.ts
source_sha256: 98d352ecdc107a5df588f006e367c743140a091e7fb2c9e8c84461345f6c69fc
context_sha256: a7b19d70651ac090532dc40e042c633a7e63f73980747a072613cace46afc35d
generated_at: 2026-12-14T10:36:31.369066+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/smtp-transport.ts

## Purpose
Implements the sender for the `smtp` mail transport: a nodemailer SMTP client that is built on first use and then reused. It lives in its own file so that `./mail-transports` (loaded early by the jest setup and the development doubles) never imports nodemailer. That keeps a test's own `jest.mock('nodemailer')` effective.

## Key elements
- `sendBySmtp(mail)`: the exported sender. It awaits `mail.render()`, then passes the finished message to the shared transporter's `sendMail`. It resolves with nodemailer's `SentMessageInfo` (the server's receipt).
- `resetTransporter()`: a test seam that clears the memoised transporter. A suite that changes the SMTP environment can then get a fresh one without resetting the module registry.
- `getTransporter()` (private): lazily builds and caches the nodemailer `Transporter` from `mailConfig()`. The environment is read on first use, not at import.
- `SMTP_TIMEOUT_MS` (10 s): applied to `connectionTimeout`, `greetingTimeout` and `socketTimeout`. nodemailer's defaults are 2 min, 30 s and 10 min. A timeout throws, so the job is retried like any other transient failure.

## Relationships
- `src/infrastructure/adapters/config.ts`: `mailConfig()` supplies `NODE_SMTP_HOST`, `NODE_SMTP_PORT`, `NODE_SMTP_NAME`, `NODE_SMTP_USER`, `NODE_SMTP_PASS` and `NODE_SMTP_REQUIRE_TLS`. The file comments also point to `SMTP_COMPANIONS` in that file, which refuses a host without its credentials at boot.
- `src/infrastructure/adapters/mail-transports.ts`: this file imports the `OutgoingMail` type from there (type-only, so no runtime import). `OutgoingMail` provides the `render()` used by `sendBySmtp`.
- `tests/unit/infrastructure/adapters/mailer-transport.test.ts`: the related unit test for the mailer transport. It is the kind of suite `resetTransporter` is meant for.

## Notes
- `secure` is `port === 465` (implicit TLS). It is a numeric comparison, so a zero-padded `0465` cannot be misread as "not 465" and open a plaintext connection to a TLS port.
- `requireTLS` is `port !== 465 && NODE_SMTP_REQUIRE_TLS`. On other ports it refuses to continue without STARTTLS, so a stripped STARTTLS advertisement cannot expose AUTH credentials.
- `disableFileAccess` and `disableUrlAccess` are both `true`. Message data cannot turn them off, so a forged job's attachment `path` or `href` cannot read local files or fetch URLs.
- Unset host, name, user and password fall back to empty strings. The code comments say a host without credentials is rejected at boot, so the empty strings only apply when no SMTP host is selected.
- Because the transporter is memoised, config changes after the first send are ignored unless `resetTransporter()` is called.
