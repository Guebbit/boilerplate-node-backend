---
source: tests/unit/infrastructure/adapters/mail-header-injection.test.ts
source_sha256: 1d7d20eec27e0adc6dbbf4991d35f8bf1ea774484088282d7614614141b7fdc9
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T08:59:32.579951+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/mail-header-injection.test.ts

## Purpose
A "learning test" that pins down a behavior of the `nodemailer` dependency: a subject containing a line break must not produce an extra mail header. The contact form passes a visitor's subject through as a plain string without stripping it, so nodemailer is the actual defence against header injection. If a nodemailer upgrade changed this behavior, this test would fail. The test references `docs/understand/defences/email.md#mail-this-app-sends`.

## Key elements
- `transport()`: builds a real nodemailer transport via `createTransport({ streamTransport: true, buffer: true, newline: 'unix' })`. It renders the message to raw RFC 5322 text in memory instead of sending it.
- `headerLinesOf(raw)`: returns the header block, meaning everything before the first blank line, as an array of lines. An injected header would show up here as a line of its own.
- The `describe` block "a subject carrying a line break, through the real nodemailer" contains one test, "stays one Subject header and never grows a Bcc header".
  - It sends a message with subject `'hi\r\nBcc: x@evil.test'`.
  - It asserts exactly one line matches `/^subject:/i`.
  - It asserts no line matches `/^bcc:/i`.

## Relationships
No graph neighbors. The only dependency is the external `nodemailer` package, which is used for real and not mocked. The test does not import any application code.

## Notes
- Because `buffer: true` makes `sent.message` a `Buffer`, the test falls back to an empty string when it isn't one. In that case no Subject line exists and the first assertion fails.
- Header matching is case-insensitive.
- The `\r\n` in the subject is the injection attempt. The test checks only the header block, not how the body or the Subject value is encoded.
