---
source: tests/unit/infrastructure/adapters/mail-transport-flags.test.ts
source_sha256: 5d67fb643fb5007f2f2d10e6320e1fc8ed99199f2d12c9a625e17d7ec11ea0f4
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T08:59:41.931572+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/mail-transport-flags.test.ts

## Purpose
Unit test that checks, against the real `nodemailer` library, that a transport created with `disableFileAccess` and `disableUrlAccess` set to true refuses message data that tries to read a local file or fetch a URL. The file's comment says the configuration matches how `smtp-transport.ts` and the log double build their transports. It exists to back the claim that message data cannot trigger file reads or URL fetches once those switches are on.

## Key elements
- `transport()`: local helper that calls `createTransport({ jsonTransport: true, disableFileAccess: true, disableUrlAccess: true })`. `jsonTransport` means nothing goes over the network.
- Test "refuses an attachment that names a file path": sends an attachment with `path: '/etc/passwd'` and expects rejection matching `/access rejected/i`.
- Test "refuses an attachment that names a URL": sends an attachment with `path: 'https://169.254.169.254/latest/meta-data/'` (a cloud metadata endpoint address) and expects the same rejection.
- Test "still sends an attachment carried as bytes": sends an attachment with `content: Buffer.from('hello')` and expects the send to resolve. This is the control case, showing the flags do not block legitimate attachments.

## Relationships
No graph neighbors. It imports only `createTransport` from `nodemailer`. It does not import any project code and repeats the transport configuration by hand, so it does not exercise the production transport files directly.

## Notes
- Because the config is duplicated, the test will not notice if the production transport code drops one of the flags. The two must be kept in sync manually.
- The tests use the real library with no mocks, so they check nodemailer's actual behavior. A nodemailer upgrade that changes the error wording would break the `/access rejected/i` match.
- `describe`, `it` and `expect` are used as globals (no test-framework import).
