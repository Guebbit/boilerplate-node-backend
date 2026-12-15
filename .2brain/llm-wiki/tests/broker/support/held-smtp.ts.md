---
source: tests/broker/support/held-smtp.ts
source_sha256: a109a3c8809ae89cc1aebbb9995b408d36fde1c6472fe32c9e418584bbc83276
context_sha256: a1fbbda2d499c7eeb9a22eca1f564568efe191207898b8c48f997dfdcf4e9c7f
generated_at: 2026-12-14T12:48:33.519484+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/broker/support/held-smtp.ts

## Purpose
A test-only fake SMTP server that accepts a message but withholds its final `250` reply until the test calls `release()`. It makes the worker's real email job (`worker.email.send`, nodemailer over `NODE_SMTP_HOST`) slow on purpose, so a test can send SIGTERM while a job is mid-flight. Nothing is added to `src/` for this.

## Key elements
- `HeldSmtp` (interface): the handle a test drives the server with.
  - `port`: the loopback port the server listens on.
  - `held()`: resolves once a message body has arrived and its final `250` is being withheld. It resolves immediately if that has already happened.
  - `release()`: sends every withheld `250`. Mails arriving afterwards are answered at once.
  - `accepted()`: counts messages whose `250` was written to a client that was still connected.
  - `stop()`: destroys all open sockets and closes the listener.
- `startHeldSmtp()`: starts the server on an OS-picked port at `127.0.0.1` and resolves with a `HeldSmtp`. It rejects on a server `error` event.
- Session handling (internal): each connection is one SMTP session. It sends the `220` greeting and parses CRLF-delimited command lines.
  - `EHLO`/`HELO` reply `250-held.test` and `250 AUTH PLAIN`.
  - `AUTH` with an inline credential gets `235`. Otherwise it replies `334` and accepts the next line as the credentials.
  - `DATA` replies `354`, then buffers until `\r\n.\r\n`.
  - `QUIT` replies `221` and ends the socket.
  - Any other command (MAIL, RCPT, RSET, NOOP) replies `250 OK`.

## Relationships
- `tests/broker/worker-shutdown.test.ts` is the consumer. It uses this server to hold an email job in progress while it sends SIGTERM, then releases the reply.
- `src/modules/users/controllers/post-user-role.ts` is a graph neighbor. This file has no direct dependency on it. The email job it points at is presumably the one that sends through the SMTP host this server fakes.

## Notes
- No TLS. The port is neither 587 nor 465, so nodemailer does not ask for it.
- `AUTH PLAIN` must be advertised, because nodemailer will not send credentials the server never offered.
- Socket errors are swallowed, so a client dropping mid-session (the SIGKILL path) is not a test failure.
- `accepted` only counts a message if the socket is still writable when the `250` goes out. A worker that gave up on the connection does not count as accepted.
- After `release()`, later mails (such as a redelivery) are answered immediately and are not withheld. There is no way to re-arm the hold.
- Only the first `held()` waiters are notified when a message is first withheld. Later calls resolve immediately because `everHeld` stays set.
