---
source: tests/broker/support/held-smtp.ts
source_sha256: a109a3c8809ae89cc1aebbb9995b408d36fde1c6472fe32c9e418584bbc83276
context_sha256: fd50ba845d87a600505f7eaa6669ea0aacdd56d9f4f7494e96c9682c50ed62b6
generated_at: 2026-12-14T08:23:06.893838+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/broker/support/held-smtp.ts

## Purpose
A fake SMTP server for tests that accepts a message body but withholds its final `250` reply until the test calls `release()`. This makes the worker's real email job (`worker.email.send`, nodemailer over `NODE_SMTP_HOST`) slow on purpose, without adding anything to `src/`. A test can send SIGTERM while nodemailer is waiting for that reply, then release it.

## Key elements
- `HeldSmtp` (interface): the handle a test drives the server with.
  - `port`: the loopback port the server listens on.
  - `held()`: resolves once a message body has arrived and its `250` is being withheld. It resolves immediately if that has already happened.
  - `release()`: sends the withheld `250` to every waiting connection. Mails arriving afterwards are answered at once.
  - `accepted()`: the number of messages whose `250` was written to a client that was still connected.
  - `stop()`: destroys all open sockets and closes the listener.
- `startHeldSmtp()`: starts the server on `127.0.0.1` on an OS-picked port (`listen(0)`) and resolves with a `HeldSmtp`. It rejects on a server `error`.
- Per-connection session logic:
  - Sends a `220` greeting.
  - Answers `EHLO`/`HELO` with `250 AUTH PLAIN`.
  - Handles `AUTH` both inline (`AUTH PLAIN <creds>`) and as a two-step exchange (`334`, then `235`).
  - Replies `354` to `DATA`, `221` to `QUIT`, and `250 OK` to everything else (`MAIL`, `RCPT`, `RSET`, `NOOP`).
  - Parses the DATA body by looking for `\r\n.\r\n`.

## Relationships
- `tests/broker/worker-shutdown.test.ts` is the consumer. It points the worker's SMTP host at this server, uses `held()` to know the job is mid-send, sends SIGTERM, then calls `release()`. It can check `accepted()` to see whether the mail was acknowledged to a connected client.

## Notes
- No TLS is implemented. This works because the port is not 587 or 465, so nodemailer does not ask for it.
- `accepted` is counted only if the socket is still writable when the answer is sent. A worker that dropped the connection (the SIGKILL path) is not counted as accepted.
- After `release()`, later messages (such as a redelivery) are answered immediately rather than withheld.
- Socket `error` events are swallowed so that a client dropping mid-session does not fail the test.
- AUTH must be advertised in the EHLO reply, because nodemailer will not send credentials that were never offered.
- Only a minimal subset of RFC 5321 is implemented. Any command not listed above gets `250 OK`.
