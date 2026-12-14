---
source: src/infrastructure/adapters/mail-transports.ts
source_sha256: 29ebbe0bf3a88466514786de36d43d496f6140b29ebd3132a2f1c909d8aca71c
context_sha256: 00dd5a91e73bd7d3d781ffe23a4dda2b55e7df1cedbd1c921e432ba7a21bbf7c
generated_at: 2026-12-14T07:43:43.010720+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/mail-transports.ts

## Purpose
The mail transport registry: it decides how an email leaves the process, selected by the `NODE_MAIL_TRANSPORT` config value. Production registers only `smtp`. Pretend transports (`log`, `outbox`) are test doubles that live in `scenarios/support/doubles/` and register themselves. The file is deliberately light: it imports no `nodemailer` or `ejs` at runtime, because the jest setup and the development doubles load it before the application.

## Key elements
- `OutgoingMail`: the message handed to a transport. It holds `request` (the envelope), `templateName` (`<module>.<template>`), `data` (the already-translated template variables) and a lazy `render()` that produces nodemailer `SendMailOptions`. A transport that records name and data instead of HTML never calls `render`.
- `MailTransportAdapter`: the transport contract.
  - `delivers(mail: MailConfig)` reports whether mail reaches a real inbox. It takes the parsed mail slice so boot checks can judge an environment other than the store's.
  - `send(mail)` hands off one message and may return a `SentMessageInfo` receipt.
- `smtpTransport` (private): `delivers` is true when `NODE_SMTP_HOST` is set. `send` dynamically imports `./smtp-transport` and calls `sendBySmtp`, so nodemailer loads on first use.
- `DEVELOPMENT_TRANSPORTS`: the names `['log', 'outbox']`. They are used only so a refusal message can explain that these transports exist only under `NODE_ENV=development`. A test keeps the list equal to what `registerDoubles` registers.
- `registerMailTransport(name, transport)`: adds or overrides a transport.
- `resolveMailTransport()`: returns the transport named by `mailConfig().NODE_MAIL_TRANSPORT`, resolved on each send. It throws for an unknown name through `requireProvider`.
- `mailDelivers(mail)`: asks the named transport's `delivers`. It returns `false` for an undefined slice or an unknown name.
- `mailTransportProbe`: a boot probe, `defineProbe('mail-transport', resolveMailTransport)`, which surfaces a typo at boot instead of on the first email.

## Relationships
- `@infrastructure/runtime/provider-registry`: supplies `createSharedProviderRegistry` (the registry, seeded with `smtp`) and `requireProvider` (the throwing lookup).
- `./config` (`mailConfig`, `MailConfig`): provides the `NODE_MAIL_TRANSPORT` value and the config slice type.
- `@infrastructure/config/define`: provides `defineProbe`.
- `./smtp-transport`: loaded lazily by the `smtp` transport.
- `@types`: provides `EmailJobPayload`, used for the `request` type.
- `scenarios/support/doubles/` (`mail-log.ts`, `mail-outbox.ts`, `register.ts`): the `log` and `outbox` doubles implement `MailTransportAdapter` and register through `registerMailTransport`. `register.ts` is the `registerDoubles` that `DEVELOPMENT_TRANSPORTS` must match.
- `./mailer`: the mail sending path that consumes the resolved transport. The file does not show this directly.
- `src/app/config.ts`: a neighbor in the graph. The file shows no direct interaction.
- Tests: `mailer-transport.test.ts` and `doubles-registry.test.ts`. The doubles test is the one that keeps `DEVELOPMENT_TRANSPORTS` in sync.

## Notes
- The registry is shared across module instances, so a double registered at boot survives a module reset.
- There is deliberately no fallback to `smtp` for an unknown name. Falling back would turn a typo into mail sent for real.
- The probe takes no config shape. The resolver imports the config, so the config cannot import the resolver without a cycle.
- `delivers` exists so production code (for example, a second factor that mails a code) can ask whether mail reaches a person, without comparing against transport names.
