---
source: src/infrastructure/adapters/smtp-transport.ts
source_sha256: 98d352ecdc107a5df588f006e367c743140a091e7fb2c9e8c84461345f6c69fc
context_sha256: a7b19d70651ac090532dc40e042c633a7e63f73980747a072613cace46afc35d
generated_at: 2026-12-14T07:45:50.666256+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/smtp-transport.ts

## Purpose
Implements the sender for the `smtp` mail transport: a nodemailer SMTP client that is built on first use and then reused. It lives in its own file so that `./mail-transports` (loaded early by the jest setup and the development doubles) never imports nodemailer. This keeps a test's own `jest.mock('nodemailer')` effective.

## Key elements
- `sendBySmtp(mail: OutgoingMail): Promise<SentMessageInfo>` — calls `mail.render()`, then passes the finished message to the shared transporter's `sendMail`. Resolves with the SMTP server's receipt.
- `resetTransporter()` — clears the memoised transporter. It is a test seam: a suite that changes the SMTP environment variables can get a fresh transporter without resetting the module registry.
- `getTransporter()` (private) — lazily builds and caches the nodemailer `Transporter` from `mailConfig()`, so the environment is read on first use and not at import.
- `SMTP_TIMEOUT_MS` (10 s) — used for the connection, greeting and socket timeouts.

## Relationships
- `./config` — `mailConfig()` supplies `NODE_SMTP_PORT`, `NODE_SMTP_NAME`, `NODE_SMTP_HOST`, `NODE_SMTP_USER`, `NODE_SMTP_PASS` and `NODE_SMTP_REQUIRE_TLS`. A comment points to `SMTP_COMPANIONS` in that file, which refuses a host without credentials at boot.
- `./mail-transports` — only the `OutgoingMail` type is imported, and it is a type-only import. That file must not import this one's dependency (nodemailer) at load time, which is why this sender is split out.
- `tests/unit/infrastructure/adapters/mailer-transport.test.ts` — the related unit test. It is the kind of suite that would use `resetTransporter` and mock nodemailer.

## Notes
- `secure` is `port === 465` (implicit TLS). The port is compared as a number, so a zero-padded `0465` cannot be misread as "not 465" and cause a plaintext connection to a TLS port.
- On every port except 465, `requireTLS` follows `NODE_SMTP_REQUIRE_TLS`. When it is on, the client refuses to continue without STARTTLS. This stops an attacker from stripping the STARTTLS advertisement to capture AUTH credentials.
- The 10 s timeouts replace nodemailer's defaults (2 min, 30 s and 10 min). A timeout is a thrown error, so the job is retried like any other transient failure.
- `disableFileAccess` and `disableUrlAccess` are set to `true` at the transport level. Attachments or parts with a `path` or `href` are refused, so message data cannot make the server read local files or fetch URLs.
- Unset host, user, pass and name fall back to empty strings.
- Documentation: `docs/understand/email-and-rendering.md#smtp-configuration`.
