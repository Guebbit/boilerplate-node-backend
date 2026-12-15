---
source: tests/unit/infrastructure/adapters/mail-transport-flags.test.ts
generated_at: 2026-12-14T13:41:39.282571+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/mail-transport-flags.test.ts

## Purpose
Unit test that checks a claim about the real `nodemailer` library. With `disableFileAccess` and `disableUrlAccess` set, message data can't make the transport read a local file or fetch a URL. The test builds a transport the same way `smtp-transport.ts` and the log double do (per the file's comment) and sends it messages that try both.

## Key elements
- `transport()`: a helper that calls `createTransport({ jsonTransport: true, disableFileAccess: true, disableUrlAccess: true })`. It uses the real library, not a mock.
- `describe('a transport with file and URL access disabled')`, which holds three cases:
  - **File path:** an attachment with `path: '/etc/passwd'` makes `sendMail` reject with an error matching `/access rejected/i`.
  - **URL:** an attachment with `path: 'https://169.254.169.254/latest/meta-data/'` (a cloud metadata endpoint) is rejected with the same error.
  - **Bytes:** an attachment with `content: Buffer.from('hello')` still resolves, so the flags don't block normal attachments.

## Relationships
The graph shows no neighbors. The only import is `createTransport` from `nodemailer`. The file's comment says the transport options mirror those used in `smtp-transport.ts` and the log double. The test doesn't import either one, so nothing ties the two sets of options together. If either changes, this test won't notice.

## Notes
- `jsonTransport: true` keeps the test off the network. The rejection happens while nodemailer resolves the attachment, before anything is sent.
- The assertions match the error message text (`/access rejected/i`), so a nodemailer wording change could break them.
- The URL case shows the intended threat: server-side request forgery (SSRF) against the metadata endpoint, and local file disclosure.
