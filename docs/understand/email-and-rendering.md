---
type: concept
audience: [developer, architect]
---

# Email & Rendering

The boilerplate ships one "outbound rendering" example that is easy to forget about because it sits outside the request/response loop:

- **Email** via [Nodemailer](https://nodemailer.com/) with [EJS](https://ejs.co/) HTML templates.

It activates only when the relevant env vars are configured.

## Where the code lives

| Concern        | File                                                                                                                                                                            |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SMTP transport | `src/infrastructure/adapters/mailer.ts`                                                                                                                                         |
| Email triggers | Each owning module's service calls its own builder in `emails.ts` — see [Mails we send](#mails-we-send) for the full list                                                       |
| Email copy     | `src/modules/<name>/emails.ts`                                                                                                                                                  |
| HTML templates | `src/modules/<name>/templates/*.ejs` — one directory per owning module (`AppModule.templates`); `shared/templates/layouts/*.ejs` holds only the include partials no module owns |

## Mails we send

One row per template (`src/modules/<name>/templates/*.ejs`, collected by `registerTemplateDirectories` in `src/infrastructure/adapters/template-registry.ts`). The `partials/` are includes. The module page describes each flow; this table is the list.

A module that sends a mail adds one row per template here; a build with no such module has no rows. This table is a per-tier list and is allowed to differ between tiers: the prose around it stays the same.

| Mail                        | Brief description                                                                                        | Template and module                                                                   | Who receives it                            |
| --------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------ |
| Verify request              | Signup, re-send, or a requested address change; says when an unconfirmed account is locked and deleted   | `account.verify-request` ([account](../modules/account.md))                           | the address being proven                   |
| Email change notice         | An address change is requested (undo link only for a proved address)                                     | `account.email-change-notice` ([account](../modules/account.md))                      | the OLD address                            |
| Email change undone         | The undo link is used                                                                                    | `account.email-change-undone` ([account](../modules/account.md))                      | the restored address                       |
| Reset request               | A password reset is requested                                                                            | `account.reset-request` ([account](../modules/account.md))                            | the account's address                      |
| Setup request               | An admin created the account with no password (links Terms + privacy; the link works 7 days)             | `account.setup-request` ([account](../modules/account.md))                            | the new user                               |
| Reset confirm               | A reset actually changed the password                                                                    | `account.reset-confirm` ([account](../modules/account.md))                            | the account owner                          |
| Password changed            | A signed-in password change                                                                              | `account.password-changed` ([account](../modules/account.md))                         | the account owner                          |
| Two factor code             | A login with the email second factor, setting that factor up, or "Confirm it's you" with an emailed code | `account.two-factor-code` ([account](../modules/account-two-factor.md))               | the account owner                          |
| Two factor changed          | A factor is added, replaced or removed, 2FA is turned off, or the codes replaced                         | `account.two-factor-changed` ([account](../modules/account-two-factor.md))            | the account owner                          |
| Two factor locked           | Too many wrong codes lock the 2FA checks, or stop the app and emailed codes                              | `account.two-factor-locked` ([account](../modules/account-two-factor.md))             | the account owner                          |
| Two factor backup code used | A backup code signs someone in, or confirms it is them for a guarded action, with the count left         | `account.two-factor-backup-code-used` ([account](../modules/account-two-factor.md))   | the account owner                          |
| Reauth code                 | Step-up for an account with no password                                                                  | `account.reauth-code` ([account](../modules/account-sessions.md))                     | the account owner                          |
| Sign in method changed      | A provider is connected to, or removed from, an existing account                                         | `account.sign-in-method-changed` ([account](../modules/account-oauth.md))             | the account owner                          |
| Deletion scheduled          | An account deletion is requested                                                                         | `account.deletion-scheduled` ([account](../modules/account.md))                       | the account owner                          |
| Restored                    | A scheduled deletion is cancelled                                                                        | `account.restored` ([account](../modules/account.md))                                 | the account owner                          |
| Deleted                     | The purge job erases the account                                                                         | `account.deleted` ([account](../modules/account.md))                                  | the account owner                          |
| Inactivity warning          | The inactivity reaper's first stage                                                                      | `account.inactivity-warning` ([account](../modules/account.md))                       | the account owner                          |
| Unverified reminder         | Day 3 and day 6 of an address nobody confirmed                                                           | `account.unverified-reminder` ([account](../modules/account.md))                      | the address being proven                   |
| Export ready                | A data export finished                                                                                   | `account.export-ready` ([account](../modules/account.md))                             | the account owner                          |
| Export failed               | A data export did not finish                                                                             | `account.export-failed` ([account](../modules/account.md))                            | the account owner                          |
| Minted                      | A credential is created                                                                                  | `api-keys.minted` ([api-keys](../modules/api-keys.md))                                | the creator                                |
| Revoked                     | Credentials are revoked wholesale                                                                        | `api-keys.revoked` ([api-keys](../modules/api-keys.md))                               | the account owner                          |
| Key to replace              | A key's owner left, lost rights, was banned, erased or may be compromised                                | `api-keys.replace` ([api-keys](../modules/api-keys.md))                               | the key managers                           |
| Revoked by a manager        | A key manager revokes a key                                                                              | `api-keys.revoked-by-manager` ([api-keys](../modules/api-keys.md))                    | the key's owner and the other key managers |
| Token created               | A personal token is created; links to the tokens page                                                    | `personal-tokens.created` ([personal-tokens](../modules/personal-tokens.md))          | the owner                                  |
| Tokens revoked              | Personal tokens are revoked wholesale, with the list and the reason; links to the tokens page            | `personal-tokens.revoked` ([personal-tokens](../modules/personal-tokens.md))          | the owner                                  |
| Token revoked by staff      | Staff revoke someone else's personal token, naming who; links to the tokens page                         | `personal-tokens.revoked-by-staff` ([personal-tokens](../modules/personal-tokens.md)) | the token's owner                          |

Kept by hand: a change that adds, removes or re-times a mail updates this table in the same change.

## Email pipeline

```mermaid
flowchart LR
    Event[App event<br/>e.g. a note published] --> Render[Render EJS template]
    Render --> Send[Nodemailer transporter]
    Send -->|SMTP| Provider[SMTP provider]
    Send -.OTel span.-> Tempo
```

### Which transport, and who decides

One named setting rather than a condition per caller — the pattern Laravel spells `MAIL_MAILER`
and Symfony `MAILER_DSN`. The names are a **registry** (`src/infrastructure/adapters/mail-transports.ts`),
the same shape as the other provider registries.

| `NODE_MAIL_TRANSPORT` | Registered by                                           | `delivers`  | What happens to the message                                                           |
| --------------------- | ------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------- |
| `smtp` _(default)_    | production                                              | with a host | Handed to the server configured below.                                                |
| `log`                 | [a double](../build/test-doubles.md): dev, jest, seeder | no          | Rendered, and the send is logged. No socket is opened — nodemailer's `jsonTransport`. |
| `outbox`              | [a double](../build/test-doubles.md): demo, some tests  | yes         | Kept in memory, where `GET /__test/emails` reads it back.                             |

**Production has `smtp` only.** `log` renders then drops every mail,
and `outbox` keeps them in memory for good: both lie about a real effect, so neither is in `src/`.
Naming one in a deployment is refused at boot like any unknown name — there is nothing to refuse
in particular, they are simply absent.

**`delivers` is what production code asks** instead of naming a transport: "does mail sent through
you reach a person?" `mailDelivers` is the function that reads it.

There is no `none`: it would differ from `log` only by skipping the render, and the render is
where a broken template surfaces.

How each caller gets its transport:

- **A run that reads mail back** forces `outbox`, so a `.env` naming `smtp` must not quietly
  empty it.
- **A test run** is set to `log` by `tests/support/setup-environment.ts`, whatever the shell says:
  `dotenv/config` may have loaded real credentials, and a stray test would deliver actual mail
  with them. A suite that wants another names it.

### Boot rules

One refusal on `mailConfig` (`src/infrastructure/adapters/config.ts`) besides the SMTP ones, and
one probe:

- **An unknown `NODE_MAIL_TRANSPORT`** is refused at boot by `mailTransportProbe`, not on the
  first email.
- **The e2e guard** (below).

### The e2e guard

A live e2e run fires mail at invented recipients. If `.env` holds real
SMTP credentials, that mail leaves the machine. So the run has its own entry point:

```sh
npm run host -- e2e:live      # or e2e:serve; e2e:live also mounts the test reset (see the demo profile)
npm run host -- e2e:worker    # only when a broker is configured: the consumers send the mail
```

All three set `NODE_E2E_RUN=1`, and boot then refuses `smtp` unless `NODE_SMTP_HOST` is `localhost`,
`127.0.0.1`, `::1` or `mailpit`. `log` and `outbox` open no socket and always pass.

For a readable inbox, run Mailpit and point the app at it (`NODE_SMTP_HOST=127.0.0.1`,
`NODE_SMTP_PORT=1025`, `NODE_SMTP_REQUIRE_TLS=false`, any user and password):

```sh
npm run compose -- --profile integrations up -d mailpit   # inbox at http://localhost:8025
# no compose: docker run -d -p 127.0.0.1:1025:1025 -p 127.0.0.1:8025:8025 \
#   -e MP_SMTP_AUTH_ACCEPT_ANY=1 -e MP_SMTP_AUTH_ALLOW_INSECURE=1 axllent/mailpit
```

### SMTP configuration

| Env var                 | Meaning                                                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_SMTP_HOST`        | SMTP server hostname.                                                                                                                                   |
| `NODE_SMTP_PORT`        | Defaults to `587` (STARTTLS). `465` enables implicit TLS.                                                                                               |
| `NODE_SMTP_REQUIRE_TLS` | Defaults to `true`: on every port but `465`, the send is refused unless the server upgrades to TLS. `false` only for a plain-SMTP sink such as Mailpit. |
| `NODE_SMTP_USER`        | SMTP username.                                                                                                                                          |
| `NODE_SMTP_PASS`        | SMTP password / app password.                                                                                                                           |
| `NODE_SMTP_NAME`        | EHLO/HELO name (optional).                                                                                                                              |
| `NODE_SMTP_SENDER`      | The `From` address (and display name) of every mail; required with the user and password.                                                               |
| `NODE_SUPPORT_EMAIL`    | The one customer-facing address (required): the contact form's mail goes there, and it is the default `Reply-To` of every mail that names none.         |

The `From` is usually a `noreply@` address, so the mailer sets `Reply-To: <NODE_SUPPORT_EMAIL>` on any
mail whose producer gave none (a contact mail gives the visitor's own address): a customer's reply
reaches a person.

A producer may also name `messageId` and `inReplyTo` on the job (the `EmailRequest` in
`asyncapi.workers.yaml`, `<local@domain>` with the brackets). The mailer sets `Message-ID`,
`In-Reply-To` and `References` from them, so a later mail files under an earlier one in a mail client.
The contact mail uses it: the first is `<task-<id>@<support domain>>`, the overdue reminder names it
as its parent. Both are optional, and a value that is not a bracketed address is refused by the schema.

Every SMTP step (dialling the server, its greeting, silence on an open socket) times out after 10 seconds, so a hung mail server frees its worker slot and the job is retried like any other transient failure (`smtp-transport.ts`).

Every send is wrapped in an OTel span (`withSpan`) so failures show up in Tempo alongside the request that triggered them.

### Templates interpolate, they do not translate

An email is usually rendered by a queue worker, in another process, after the request that asked for it is gone — so there is no locale to resolve a translation key against at that point. The copy is therefore resolved **before** the job is published: a module's `emails.ts` takes the language as an argument, binds its own `t` to it, and returns an `EmailContent` — the template name, the subject, and every string the template prints, down to the `locale` that fills `<html lang>` and the footer line the shared partial shows. `enqueueEmail` adds nothing and resolves nothing; it publishes exactly what the builder produced.

The consequences are worth knowing:

- Templates contain no `t(...)` calls. `<%= greeting %>`, never `<%= t('…') %>`.
- The workers import no i18n at all, and cannot silently send an email in the boot language.
- A template that grows a line grows a field in the one `emails.ts` that builds it — and a variable that is never supplied is an EJS `ReferenceError`, not a blank line.
- `tests/unit/infrastructure/adapters/mailer-templates.test.ts` renders every template, in every supported locale, through those builders — which is where a missing key surfaces.

### Using a hosted provider

There is no provider-specific code here, and none is needed: SendGrid, Mailgun, SES, Postmark, Resend and Brevo all expose an SMTP relay, so switching to one is an `.env` change. SendGrid, for example:

```bash
NODE_SMTP_HOST=smtp.sendgrid.net
NODE_SMTP_PORT=587
NODE_SMTP_USER=apikey          # the literal string "apikey"
NODE_SMTP_PASS=SG.xxxxxxxx     # your API key
```

Reach for a provider's HTTP SDK instead of its SMTP relay only when you actually need something SMTP cannot give you — most commonly a host that blocks outbound SMTP ports, or provider-side features like batch personalizations and hosted templates (the latter being redundant here, since bodies are rendered from EJS before they reach the transport). Nodemailer accepts any transport object, so that swap is confined to `createTransport(...)` in `mailer.ts`.

## Works with

- **[RabbitMQ](./rabbitmq.md)** — email jobs are normally not sent synchronously. The controller calls `enqueueEmail()`, which publishes to the RabbitMQ `emails` queue and returns immediately. The `email.worker.ts` consumer picks up the job and calls Nodemailer in the background — so the HTTP response doesn't wait for SMTP. No mail carries a file: the message stays small and JSON-serializable. The few mails a person is waiting on (a sign-in link or a one-time code) go to their own `worker.email.urgent` queue. With the broker configured but down the job is held in the database and a worker sends it; direct Nodemailer is only the no-broker path. → [How it's used — emails](./rabbitmq.md#how-it-s-used)

## External references

- [Nodemailer SMTP options](https://nodemailer.com/smtp/) — transport config reference (TLS, auth, pool settings)

## Read next

- [Runtime](./runtime.md)
- [Security](./security.md) — what the mail pipeline's links are held to
- [OpenTelemetry](../operate/opentelemetry.md) — SMTP calls appear as spans
