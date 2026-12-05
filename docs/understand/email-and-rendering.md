---
type: concept
audience: [developer, architect]
---

# Email & PDF Rendering

The boilerplate ships two "outbound rendering" examples that are easy to forget about because they sit outside the request/response loop:

- **Email** via [Nodemailer](https://nodemailer.com/) with [EJS](https://ejs.co/) HTML templates.
- **PDF generation** (invoices, credit notes) via [puppeteer-core](https://pptr.dev/).

Both are optional: they only activate when the relevant env vars / browser binary are configured.

## Where the code lives

| Concern        | File                                                                                                                                                                            |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SMTP transport | `src/infrastructure/adapters/mailer.ts`                                                                                                                                         |
| Email triggers | Each owning module's service calls its own builder in `emails.ts` — see [Mails we send](#mails-we-send) for the full list                                                       |
| Email copy     | `src/modules/<name>/emails.ts`                                                                                                                                                  |
| HTML templates | `src/modules/<name>/templates/*.ejs` — one directory per owning module (`AppModule.templates`); `shared/templates/layouts/*.ejs` holds only the include partials no module owns |
| PDF rendering  | `src/modules/invoicing/services/render.ts` — `GET /orders/{id}/invoice` and `/credit-notes/{creditNoteId}` both render through it; see [invoicing](../modules/invoicing.md)     |

## Mails we send

One row per template (`src/modules/<name>/templates/*.ejs`, collected by `registerTemplateDirectories` in `src/infrastructure/adapters/template-registry.ts`). The invoice and credit-note documents are PDFs, not mail, and the `partials/` are includes. The module page describes each flow; this table is the list.

| Template                              | Module                                                              | Sent when                                                                                                                                                                                                                                                       | Who gets it                                                                  |
| ------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `account.verify-request`              | [account](../modules/account.md)                                    | signup, re-send, or a requested address change                                                                                                                                                                                                                  | the address being proven                                                     |
| `account.email-change-notice`         | [account](../modules/account.md)                                    | an address change is requested                                                                                                                                                                                                                                  | the OLD address                                                              |
| `account.reset-request`               | [account](../modules/account.md)                                    | a password reset is requested                                                                                                                                                                                                                                   | the account's address                                                        |
| `account.setup-request`               | [account](../modules/account.md)                                    | an admin created the account with no password (links Terms + privacy)                                                                                                                                                                                           | the new user                                                                 |
| `account.reset-confirm`               | [account](../modules/account.md)                                    | a reset actually changed the password                                                                                                                                                                                                                           | the account owner                                                            |
| `account.password-changed`            | [account](../modules/account.md)                                    | a signed-in password change                                                                                                                                                                                                                                     | the account owner                                                            |
| `account.two-factor-code`             | [account](../modules/account-two-factor.md)                         | a login with the email second factor, setting that factor up, or "Confirm it's you" with an emailed code                                                                                                                                                        | the account owner                                                            |
| `account.two-factor-changed`          | [account](../modules/account-two-factor.md)                         | a factor is added, replaced or removed, 2FA is turned off, or the codes replaced                                                                                                                                                                                | the account owner                                                            |
| `account.two-factor-locked`           | [account](../modules/account-two-factor.md)                         | too many wrong codes lock the 2FA checks, or stop the app and emailed codes                                                                                                                                                                                     | the account owner                                                            |
| `account.two-factor-backup-code-used` | [account](../modules/account-two-factor.md)                         | a backup code signs someone in, or confirms it is them for a guarded action, with the count left                                                                                                                                                                | the account owner                                                            |
| `account.reauth-code`                 | [account](../modules/account-sessions.md)                           | step-up for an account with no password                                                                                                                                                                                                                         | the account owner                                                            |
| `account.sign-in-method-changed`      | [account](../modules/account-oauth.md)                              | a provider is connected to, or removed from, an existing account                                                                                                                                                                                                | the account owner                                                            |
| `account.deletion-scheduled`          | [account](../modules/account.md)                                    | an account deletion is requested                                                                                                                                                                                                                                | the account owner                                                            |
| `account.restored`                    | [account](../modules/account.md)                                    | a scheduled deletion is cancelled                                                                                                                                                                                                                               | the account owner                                                            |
| `account.deleted`                     | [account](../modules/account.md)                                    | the purge job erases the account                                                                                                                                                                                                                                | the account owner                                                            |
| `account.inactivity-warning`          | [account](../modules/account.md)                                    | the inactivity reaper's first stage                                                                                                                                                                                                                             | the account owner                                                            |
| `account.export-ready`                | [account](../modules/account.md)                                    | a data export finished                                                                                                                                                                                                                                          | the account owner                                                            |
| `account.export-failed`               | [account](../modules/account.md)                                    | a data export did not finish                                                                                                                                                                                                                                    | the account owner                                                            |
| `api-keys.minted`                     | [api-keys](../modules/api-keys.md)                                  | a credential is created                                                                                                                                                                                                                                         | the minter                                                                   |
| `api-keys.revoked`                    | [api-keys](../modules/api-keys.md)                                  | credentials are revoked wholesale                                                                                                                                                                                                                               | the account owner                                                            |
| `orders.order-confirm`                | [orders](../modules/orders.md)                                      | an order is placed                                                                                                                                                                                                                                              | the customer                                                                 |
| `orders.order-hold-expired`           | [orders](../modules/orders.md)                                      | a stock hold lapsed unpaid                                                                                                                                                                                                                                      | the customer                                                                 |
| `orders.order-canceled`               | [orders](../modules/orders.md)                                      | a person (the buyer or staff) cancels an order                                                                                                                                                                                                                  | the customer                                                                 |
| `payments.payment-received`           | [payments](../modules/payments.md)                                  | a payment settles                                                                                                                                                                                                                                               | the customer                                                                 |
| `payments.transfer-instructions`      | [payments](../modules/payments.md)                                  | a bank-transfer payment opens                                                                                                                                                                                                                                   | the customer                                                                 |
| `payments.transfer-expired`           | [payments](../modules/payments.md)                                  | the sweep cancels a transfer order past its deadline                                                                                                                                                                                                            | the customer                                                                 |
| `payments.refund-issued`              | [payments](../modules/payments.md)                                  | a refund outside a return settles                                                                                                                                                                                                                               | the customer                                                                 |
| `payments.refund-undeliverable`       | [payments](../modules/payments.md)                                  | a refund cannot reach the card                                                                                                                                                                                                                                  | the customer                                                                 |
| `delivery.shipment-shipped`           | [delivery](../modules/delivery.md)                                  | a shipment leaves, or its tracking code is added or corrected                                                                                                                                                                                                   | the buyer                                                                    |
| `delivery.shipment-delivered`         | [delivery](../modules/delivery.md)                                  | a shipment is delivered                                                                                                                                                                                                                                         | the buyer                                                                    |
| `delivery.shipment-lost`              | [delivery](../modules/delivery.md)                                  | staff report a parcel lost or damaged                                                                                                                                                                                                                           | the buyer                                                                    |
| `delivery.hold-notice`                | [delivery](../modules/delivery.md)                                  | a hold gives the buyer something to do or read                                                                                                                                                                                                                  | the buyer                                                                    |
| `delivery.fulfillment-delayed`        | [delivery](../modules/delivery.md)                                  | a waiting fulfillment order's date moved or will be missed                                                                                                                                                                                                      | the buyer                                                                    |
| `returns.notice`                      | [returns](../modules/returns.md)                                    | one template, nine kinds: `withdrawal-acknowledged`, `withdrawal-recorded`, `return-requested`, `return-opened`, `return-approved`, `return-declined`, `return-closed`, `return-replaced`, `return-repaired`                                                    | the customer                                                                 |
| `orders.purchase-hold-placed`         | [orders](../modules/orders.md#the-purchase-hold)                    | a checkout is paused for review                                                                                                                                                                                                                                 | the held buyer                                                               |
| `stock-alerts.back-in-stock`          | [stock-alerts](../modules/stock-alerts.md)                          | a product the buyer asked about can be ordered again                                                                                                                                                                                                            | the person who asked, unless the account is locked or its address unverified |
| `notifications.staff-notice`          | [notifications](../modules/notifications.md#work-notices-for-staff) | a work notice whose route says `email: 'now'`: a to-do opened, due in three days or overdue, a purchase hold, a refund, ship or stock write whose outcome is unknown                                                                                            | staff holding the notice's sets                                              |
| `shop-tasks.staff-digest`             | [shop-tasks](../modules/shop-tasks.md)                              | the daily digest (the weekly one for the late-preorder summary), when a summary appeared or grew                                                                                                                                                                | staff whose role does that work                                              |
| `tasks.contact`                       | [tasks](../modules/tasks.md#who-is-told)                            | a contact message arrives, once more three days before a privacy request is due, and once more when it is overdue: the full message, the order number, `[#ref]` (and `[privacy]`) in the subject, a link to the item, a plain-text part, `Reply-To` the visitor | the main mailbox (`NODE_SUPPORT_EMAIL`)                                      |
| `tasks.contact-waiting`               | [tasks](../modules/tasks.md#who-is-told)                            | the same moments as `tasks.contact`, but only while the support mailbox is a help desk ([zammad](../modules/zammad.md#the-hand-over)) and a message fell back to a to-do: `[#ref]` and a link to the item, no address, name or text, no `Reply-To`              | the main mailbox (`NODE_SUPPORT_EMAIL`)                                      |
| `tasks.erasure-notice`                | [tasks](../modules/tasks.md#who-is-told)                            | an erasure deleted contact messages: their `[#ref]`s only, never an address, name or text, so staff can delete the mailbox copies (not sent while the support mailbox is a help desk) ([the guide](../use-the-shop/support.md#mailbox-after-erasure))           | the main mailbox (`NODE_SUPPORT_EMAIL`)                                      |

Kept by hand: a change that adds, removes or re-times a mail updates this table in the same change.

## Email pipeline

```mermaid
flowchart LR
    Event[App event<br/>e.g. password reset] --> Render[Render EJS template]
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

**Production has `smtp` only.** `log` renders then drops every reset, verification and 2FA email,
and `outbox` keeps them in memory for good: both lie about a real effect, so neither is in `src/`.
Naming one in a deployment is refused at boot like any unknown name — there is nothing to refuse
in particular, they are simply absent.

**`delivers` is what production code asks** instead of naming a transport: "does mail sent through
you reach a person?" The email second factor reads it through `mailDelivers`.

There is no `none`: it would differ from `log` only by skipping the render, and the render is
where a broken template surfaces.

How each caller gets its transport:

- **The demo profile** forces `outbox`. `GET /__test/emails` is its control surface — the paired
  e2e suite reads a password-reset token out of it — so a `.env` naming `smtp` must not quietly
  empty it.
- **A test run** is set to `log` by `tests/support/setup-environment.ts`, whatever the shell says:
  `dotenv/config` may have loaded real credentials, and a stray test would deliver actual mail
  with them. A suite that wants another names it.
- **`scenarios/apply.ts`** sets `log` for the same reason a staging box would: seeding PLACES
  orders, so every one of them wants to email a recipient the seeder invented.

### Boot rules

One refusal on `mailConfig` (`src/infrastructure/adapters/config.ts`) besides the SMTP ones, and
one probe:

- **An unknown `NODE_MAIL_TRANSPORT`** is refused at boot by `mailTransportProbe`, not on the
  first email.
- **The e2e guard** (below).

### The e2e guard

A live e2e run fires signup, reset and order mail at invented recipients. If `.env` holds real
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

Every send is wrapped in an OTel span (`withSpan`) so failures show up in [Tempo](../operate/tempo.md) alongside the request that triggered them.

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

## PDF pipeline

```mermaid
flowchart LR
    Controller[Invoice controller] --> HTML[Render EJS to HTML]
    HTML --> Puppeteer[puppeteer-core launches browser]
    Puppeteer --> PDF[Return PDF stream]
    PDF --> Response[HTTP response]
```

`puppeteer-core` does **not** download Chromium. You must either install a system browser and point Puppeteer at it, or swap to the full `puppeteer` package. Without an executable, `GET /orders/{id}/invoice` and `/credit-notes/{creditNoteId}` both answer `500` — see [Hosting](../operate/hosting.md) and the `runtime` stage of `docker/Dockerfile`, which installs Chromium where the [`browser`](../modules/browser.md) module is. The placed-order email carries no invoice at all (nothing is invoiced yet at that point), so it is unaffected either way.

**The invoice's look and its logo.** The page may fetch nothing from the network, so the invoice logo is an inline `data:` URI and its styles live in the module's own template; see [How the PDF looks](../modules/invoicing.md#the-pdf).

**Renders are bounded, and a finished PDF is kept.** At most two Chromium processes run at once, up
to 10 more renders wait, and the next is refused with `503` + `Retry-After` instead of queueing
without limit; one render gets 30 seconds in all, after which its browser is closed and its slot
freed. An invoice or credit note is rendered on its first download and then read from a private
directory for `NODE_INVOICE_PDF_RETENTION_DAYS` — see [Invoicing](../modules/invoicing.md#downloading-a-document).

**The browser inside the hardened container.** Production's `app` runs on a read-only filesystem with a
256 MB `noexec` tmpfs at `/tmp`, and Chromium needs three things from that shape. Two are set in
`launchOptions` (`browser/services/pdf.ts`): a writable `HOME` (its crash handler aborts the launch without one, so
HOME points at a directory made for that render and deleted after it, so crash data never outlives
the render or reaches another), and `--disable-dev-shm-usage` (shared memory lands in `/tmp` instead
of a 64 MB `/dev/shm`). The third is Puppeteer's own default: a profile directory under `/tmp`. Measured with two concurrent renders:
about 9 MB of `/tmp`, nothing in `/dev/shm`. `compose.production.yaml` gives `app` `mem_limit: 1g`
(measured, with a 600 MB Node heap beside the renders: no OOM kill), `memswap_limit` equal to it and
`pids_limit: 256`. podman-compose 1.6.0 ignores `memswap_limit` (fix merged upstream, PR #1574,
unreleased): under podman-compose the container may still swap.

**Shutdown waits for a render in flight.** A caller downloading an invoice or credit note can have
a process reach its exit mid-render. Exiting there orphans the Chromium it launched, and its
temporary profile stays on disk. `shutdownInfra` therefore runs every module's `settle` hook, and
`browser`'s waits for every render already started — bounded by a quarter of the graceful-shutdown timeout, so
a hung browser cannot hold the exit hostage and the stores behind it still get their turn to close.

Neither document is ever re-rendered from live config: `invoicing`'s own `Invoice`/`CreditNote`
rows are the system of record, frozen once at issue, and every render reads the same row again —
see [invoicing](../modules/invoicing.md). An invoice download is a synchronous HTTP response, never a queued message: no mail carries a file.

## Works with

- **[RabbitMQ](./rabbitmq.md)** — email jobs are normally not sent synchronously. The controller calls `enqueueEmail()`, which publishes to the RabbitMQ `emails` queue and returns immediately. The `email.worker.ts` consumer picks up the job and calls Nodemailer in the background — so the HTTP response doesn't wait for SMTP. No mail carries a file: the message stays small and JSON-serializable. The few mails a person is waiting on (the verification, reset, two-factor, export-ready and deletion links) go to their own `worker.email.urgent` queue. With the broker configured but down the job is held in the database and a worker sends it; direct Nodemailer is only the no-broker path. → [How it's used — emails](./rabbitmq.md#how-it-s-used)

## External references

- [Nodemailer SMTP options](https://nodemailer.com/smtp/) — transport config reference (TLS, auth, pool settings)
- [Puppeteer API](https://pptr.dev/api) — needed when extending the PDF generation beyond the invoice example

## Read next

- [Runtime](./runtime.md)
- [Security](./security.md) — password reset flow ties in here
- [OpenTelemetry](../operate/opentelemetry.md) — SMTP/Puppeteer calls appear as spans
