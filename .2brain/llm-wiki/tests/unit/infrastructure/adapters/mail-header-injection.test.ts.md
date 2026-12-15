---
source: tests/unit/infrastructure/adapters/mail-header-injection.test.ts
source_sha256: 1d7d20eec27e0adc6dbbf4991d35f8bf1ea774484088282d7614614141b7fdc9
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T13:41:29.552904+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/mail-header-injection.test.ts

## Purpose
A learning test that pins down how the real `nodemailer` library handles a subject containing a CRLF. The contact form passes a visitor's subject through as a plain string and does no stripping of its own, so nodemailer is the only defence against email header injection. If a nodemailer upgrade changed this behavior, the test fails. It references `docs/understand/defences/email.md#mail-this-app-sends`.

## Key elements
- `transport()`: builds a real nodemailer transport with `streamTransport: true`, `buffer: true` and `newline: 'unix'`. This renders the raw RFC 5322 message in memory instead of sending it.
- `headerLinesOf(raw)`: returns the header block as an array of lines. It takes everything before the first blank line (`\n\n`) and splits it on `\n`.
- The `describe` block "a subject carrying a line break, through the real nodemailer" has one test, "stays one Subject header and never grows a Bcc header".
  - The test sends a message with the subject `'hi\r\nBcc: x@evil.test'`.
  - It asserts that exactly one line matches `/^subject:/i`.
  - It asserts that no line matches `/^bcc:/i`.

## Relationships
The file has no graph neighbors and imports only `createTransport` from `nodemailer`. It doesn't import or mock any application code. The test exercises the third-party library directly.

## Notes
- Nothing is mocked. The test depends on nodemailer's actual rendering.
- `sent.message` is only read when it is a `Buffer`. Otherwise the header string is empty, no Subject line is found, and the first assertion fails. The comment in the file says this is deliberate.
- The header matching is case-insensitive. A header injected through the subject would appear as its own line in the header block.
