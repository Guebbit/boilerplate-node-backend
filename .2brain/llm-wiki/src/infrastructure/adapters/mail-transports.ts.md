---
source: src/infrastructure/adapters/mail-transports.ts
source_sha256: 29ebbe0bf3a88466514786de36d43d496f6140b29ebd3132a2f1c909d8aca71c
context_sha256: 38cccb9600b22a0a66f751e058f3510e1f448887324e5c65c13f56c97c513120
generated_at: 2026-12-29T06:03:03.501626+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/mail-transports.ts

## Purpose
The mail transport registry: it decides how an email leaves the process, selected by `NODE_MAIL_TRANSPORT`. Production registers only `smtp`. Transports that only pretend to send (`log`, `outbox`) are test doubles that live in `scenarios/support/doubles/` and are registered by the development doubles and by jest. The file is deliberately light (no `nodemailer` or `ejs` imports at runtime) because jest setup and the development doubles load it before the application.

## Key elements
- `OutgoingMail`: what a transport is handed. It holds `request` (the caller's envelope), `templateName` (`<module>.<template>`), `data` (translated template variables) and a lazy `render()` that produces nodemailer `SendMailOptions`. A recording transport can skip `render()`, so no render happens.
- `MailTransportAdapter`: the transport contract.
  - `delivers(mail: MailConfig)` says whether mail through this transport reaches a real inbox. It takes the parsed mail slice so boot checks can judge a given environment.
  - `send(mail)` hands off one message and returns an optional `SentMessageInfo`.
- `smtpTransport` (private): `delivers` is true when `NODE_SMTP_HOST` is set. `send` dynamically imports `./smtp-transport` and calls `sendBySmtp`, so nodemailer loads on first use.
- `DEVELOPMENT_TRANSPORTS`: the names `['log', 'outbox']`. They are used only so the error for a refused double can explain why it is unavailable.
- `registerMailTransport(name, transport)`: adds or, in tests, overrides a transport.
- `resolveMailTransport()`: returns the transport named by `mailConfig().NODE_MAIL_TRANSPORT` (`smtp` when unset), resolved per send. It throws for an unknown name instead of falling back to `smtp`.
- `mailDelivers(mail)`: returns whether the named transport delivers to a real inbox. It returns `false` for an undefined slice or an unknown transport name.
- `mailTransportProbe`: a boot probe (`defineProbe('mail-transport', resolveMailTransport)`) that catches a bad transport name at boot instead of on the first email.

## Relationships
- `./config` (`mailConfig`, `MailConfig`): supplies `NODE_MAIL_TRANSPORT` and the mail slice. This file imports the config, so the config cannot import the resolver. That is why the probe has a shape-less slice.
- `@infrastructure/runtime/provider-registry`: `createSharedProviderRegistry` builds the registry, which is shared across module instances, and `requireProvider` does the lookup and error reporting.
- `@infrastructure/config/define`: `defineProbe` creates the boot probe.
- `./smtp-transport`: lazily loaded by the `smtp` transport for `sendBySmtp`.
- `@types`: provides `EmailJobPayload`, used for `OutgoingMail.request`.
- `./mailer`: the likely consumer that calls `resolveMailTransport()` and `send`. This file doesn't show that link.
- `src/modules/account/two-factor/methods/email.ts`: a second factor that mails a code. It can use `delivers` and `mailDelivers` instead of comparing transport names.
- Tests (`mailer-transport.test.ts`, `doubles-registry.test.ts`): the doubles registry test keeps `DEVELOPMENT_TRANSPORTS` equal to what `registerDoubles` registers.

## Notes
- An unknown `NODE_MAIL_TRANSPORT` throws rather than defaulting to `smtp`, so a typo cannot send real mail.
- `log` and `outbox` are named only here. Their implementations are outside production code, and they load only under `NODE_ENV=development` or in jest.
- The registry is shared, so a double registered at boot survives a module reset.
- Keep this file free of static `nodemailer` and `ejs` imports (only type imports are used).
