---
source: src/infrastructure/adapters/mail-transports.ts
source_sha256: 29ebbe0bf3a88466514786de36d43d496f6140b29ebd3132a2f1c909d8aca71c
context_sha256: db56a7174c4ab4db8dd849f95c688ceb4edd7374f2e519b0aeea9b735fc3e730
generated_at: 2026-12-29T05:15:51.251145+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/mail-transports.ts

## Purpose
The mail transport registry: it decides how an email leaves the process, selected by `NODE_MAIL_TRANSPORT`. Production registers only `smtp`. Pretend transports (`log`, `outbox`) are test doubles that live in `scenarios/support/doubles/` and are registered by the development doubles and by jest. The file is deliberately light: it imports no `nodemailer` or `ejs` at runtime, because jest setup and the development doubles load it before the application.

## Key elements
- `OutgoingMail` (interface): what a transport receives. It has `request` (the envelope), `templateName` (`<module>.<template>`), `data` (translated template variables) and a lazy `render()` that produces nodemailer `SendMailOptions`. A transport that never calls `render` never renders.
- `MailTransportAdapter` (interface): `delivers(mail: MailConfig)` says whether mail reaches a real inbox. `send(mail)` hands off one message and returns an optional `SentMessageInfo`.
- `smtpTransport` (private): `delivers` is true when `NODE_SMTP_HOST` is set. `send` dynamically imports `./smtp-transport` and calls `sendBySmtp`, so nodemailer loads on first send.
- `DEVELOPMENT_TRANSPORTS`: the names `['log', 'outbox']`. They are used only so the refusal message can explain that these load only under `NODE_ENV=development`. A test keeps the list equal to what `registerDoubles` registers.
- `registerMailTransport(name, transport)`: adds or overrides a transport in the registry.
- `resolveMailTransport()`: returns the transport named by `mailConfig().NODE_MAIL_TRANSPORT`, resolved on each send. It uses `requireProvider` and throws on an unknown name.
- `mailDelivers(mail)`: asks the named transport's `delivers`. It returns `false` for an `undefined` slice or an unknown name. Boot checks that depend on a person receiving mail use it.
- `mailTransportProbe`: a boot probe built with `defineProbe('mail-transport', resolveMailTransport)`. It surfaces a bad transport name at boot instead of on the first email.

## Relationships
- `./config` (`mailConfig`, `MailConfig`): supplies `NODE_MAIL_TRANSPORT`, `NODE_SMTP_HOST` and the parsed mail slice. The config cannot import this file, which is why the probe has no shape of its own.
- `@infrastructure/runtime/provider-registry`: provides `createSharedProviderRegistry` and `requireProvider`. The registry is shared across module instances.
- `@infrastructure/config/define`: provides `defineProbe`.
- `./smtp-transport`: provides `sendBySmtp`, lazily imported by the `smtp` transport.
- `@types`: provides the `EmailJobPayload['request']` type.
- Tests: `mailer-transport.test.ts` and `doubles-registry.test.ts` are the related tests. The doubles test is the one that keeps `DEVELOPMENT_TRANSPORTS` in line with `registerDoubles`.

## Notes
- An unknown `NODE_MAIL_TRANSPORT` throws rather than falling back to `smtp`. A fallback would turn a typo into mail sent for real.
- The registry is created through `createSharedProviderRegistry`, so doubles registered at boot survive a module reset.
- `delivers` takes the mail slice as an argument because a boot check may judge an environment it was handed (`mailConfig.readIn`), not the store's.
- Code that needs to know whether mail reaches a person, such as a second factor that mails a code, should call `mailDelivers`. It should not compare transport names.
