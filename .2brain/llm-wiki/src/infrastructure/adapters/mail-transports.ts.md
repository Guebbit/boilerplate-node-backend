---
source: src/infrastructure/adapters/mail-transports.ts
source_sha256: 29ebbe0bf3a88466514786de36d43d496f6140b29ebd3132a2f1c909d8aca71c
context_sha256: f5b25afaf5c9bf4216769904fa62bcf6b457473cb92169ea6830ab6a5807a263
generated_at: 2026-12-14T10:34:19.279190+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/mail-transports.ts

## Purpose
The mail transport registry: it decides how an email leaves the process, selected by `NODE_MAIL_TRANSPORT`. Production registers only `smtp`. Transports that merely pretend to send (`log`, `outbox`) are test doubles registered from `scenarios/support/doubles/`. The file is deliberately light, with no `nodemailer` or `ejs` imports at runtime, because jest setup and the development doubles load it before the application.

## Key elements
- `OutgoingMail`: what a transport receives. It holds the `request` envelope, `templateName` (`<module>.<template>`), the translated template `data`, and a lazy `render()` that produces the nodemailer `SendMailOptions`. A recording transport can skip `render()`, so no render happens.
- `MailTransportAdapter`: the transport contract.
  - `delivers(mail: MailConfig)` says whether mail reaches a real inbox.
  - `send(mail)` hands off one message and returns an optional `SentMessageInfo` receipt.
- `smtpTransport` (private): `delivers` is true when `NODE_SMTP_HOST` is set. `send` dynamically imports `./smtp-transport` and calls `sendBySmtp`, so nodemailer loads on the first send.
- `DEVELOPMENT_TRANSPORTS`: the names `['log', 'outbox']`. It is used only so a refusal message can explain that these load only under `NODE_ENV=development`.
- `registerMailTransport(name, transport)`: adds or overrides a transport in the registry.
- `resolveMailTransport()`: returns the transport named by `mailConfig().NODE_MAIL_TRANSPORT`, resolved on each send. It throws for an unknown name.
- `mailDelivers(mail)`: whether a parsed mail slice sends to a real inbox. It returns `false` for an `undefined` slice or an unknown transport name.
- `mailTransportProbe`: a boot probe (`defineProbe('mail-transport', resolveMailTransport)`) that surfaces a bad transport name at boot instead of on the first email.

## Relationships
- **`./config` (`mailConfig`, `MailConfig`)**: supplies the selected transport name and the SMTP host. `src/app/config.ts` and `src/infrastructure/config/define.ts` are the neighbors on the config side. The probe is built with `defineProbe` from `define.ts`.
- **`@infrastructure/runtime/provider-registry`**: provides `createSharedProviderRegistry`, which backs the registry, and `requireProvider`, which does the lookup and throws on an unknown name.
- **`./smtp-transport`**: the lazily imported `sendBySmtp` implementation behind the `smtp` transport.
- **`./mailer`**: the sender that calls `resolveMailTransport()` and hands the transport an `OutgoingMail`.
- **`scenarios/support/doubles/mail-log.ts`, `mail-outbox.ts`, `register.ts`**: implement and register the `log` and `outbox` transports through `registerMailTransport`.
- **`src/modules/account/two-factor/methods/email.ts`**: the email second factor asks `delivers` / `mailDelivers` instead of comparing transport names.
- **`@types` (`EmailJobPayload`)**: the source of the `request` envelope type.
- **Tests**: `mailer-transport.test.ts` and `doubles-registry.test.ts` cover the registry. The second keeps `DEVELOPMENT_TRANSPORTS` equal to what `registerDoubles` registers.

## Notes
- An unknown `NODE_MAIL_TRANSPORT` throws rather than falling back to `smtp`. A fallback would turn a typo into mail sent for real.
- The registry is shared across module instances, so doubles registered at boot survive a module reset.
- `delivers` takes the mail slice as an argument because boot checks judge an environment they were handed (`mailConfig.readIn`), not the store's.
- The probe has no shape of its own. The resolver imports the config, so the config cannot import the resolver.
