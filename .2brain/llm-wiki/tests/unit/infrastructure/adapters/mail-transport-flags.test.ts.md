---
source: tests/unit/infrastructure/adapters/mail-transport-flags.test.ts
generated_at: 2026-12-19T06:34:26.996428+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/mail-transport-flags.test.ts

## Purpose
A unit test that checks, against the real `nodemailer` library, that a transport created with `disableFileAccess: true` and `disableUrlAccess: true` can't read local files or fetch URLs from message data. The file's own comment says `smtp-transport.ts` and the log double use these same two switches. The test builds a transport the same way and sends it messages that try both.

## Key elements
- `transport()`: a local helper. It calls `createTransport({ jsonTransport: true, disableFileAccess: true, disableUrlAccess: true })` from `nodemailer`. `jsonTransport` means nothing is actually sent over a network.
- Test "refuses an attachment that names a file path": sends an attachment with `path: '/etc/passwd'`. It expects the send to reject with an error matching `/access rejected/i`.
- Test "refuses an attachment that names a URL": sends an attachment with `path: 'https://169.254.169.254/latest/meta-data/'`, a cloud metadata endpoint address. It expects the same rejection.
- Test "still sends an attachment carried as bytes": sends an attachment with `content: Buffer.from('hello')`. It expects the send to resolve, which shows that inline content is still allowed.

## Relationships
This file has no graph neighbors. Its only import is `createTransport` from `nodemailer`. It doesn't import `smtp-transport.ts` or the log double, which its comment mentions. It reproduces their configuration by hand, so it tests nodemailer's behavior with these flags, not those modules' code.

## Notes
- If `smtp-transport.ts` or the log double changes its flags, this test won't catch it. The test's copy of the options has to be kept in sync manually.
- The rejection checks match the message text `access rejected` case-insensitively. A change to nodemailer's wording could break them.
