---
type: concept
audience: [developer]
---

# invoicing

Frozen invoice and credit-note documents, issued from payment and refund events.

::: tip At a glance
**Owns** — the `Invoice`/`CreditNote` collections and their own numbering series, outright.
**Depends on** — [`browser`](./browser.md) (`renderHtmlToPdf`: the Chromium that prints a document), [`orders`](./orders.md) (the VAT breakdown, the seller's jurisdiction, an
auth-scoped order read), [`payments`](./payments.md) (`PAYMENT_REFUNDED`), [`site`](./site.md#operator-identity) (the seller block) and [`shop`](./shop.md) (the numbering zone).
**Breaks if you change** — `orders`' `ORDER_STATUS_CHANGED` payload shape, or `payments`'
`PAYMENT_REFUNDED` one; both listeners below read them by name.
:::

## Its neighbourhood

<!-- module-graph:invoicing:start -->

_Solid arrows are imports. Dotted arrows are domain events — the return path an import
graph cannot see._

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 60}}}%%
flowchart LR
    invoicing["invoicing<br/><i>this module</i>"]
    browser["browser"]
    orders["orders"]
    payments["payments"]
    shop["shop"]
    site["site"]
    stats["stats"]

    stats --> invoicing
    invoicing --> browser
    invoicing --> orders
    invoicing --> payments
    invoicing --> shop
    invoicing --> site
    orders -. "order.billing_corrected" .-> invoicing
    orders -. "order.status_changed" .-> invoicing
    payments -. "payment.refunded" .-> invoicing

    classDef core fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef supporting fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef generic fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef centre fill:#ede9fe,stroke:#7c3aed,stroke-width:2px,color:#111827;
    class orders core;
    class payments,shop,stats supporting;
    class browser,site generic;
    class invoicing centre;
```

<!-- module-graph:invoicing:end -->

## The story

`orders` prints an order confirmation / receipt. It is not a tax invoice: it is numbered and
emailed before any payment, and it does not freeze what it says. This module is the real thing.

The model here is Stripe's invoice lifecycle (finalize once, void rather than delete) and Magento's
"invoice at capture, credit memo at refund" — an invoice is minted from a FACT (the order was paid),
never from a request, and it is immutable from the moment it exists.

::: tip Shares a URL, not a folder
`GET /orders/{id}/invoice` and `GET /orders/{id}/credit-notes` mount at `/orders`, the same prefix
`orders` itself answers at — see [`addresses`](./addresses.md) for the precedent (`/account`,
shared with `account`) and `docs/build/contract-fragmentation.md` for why fragmenting by `basePath`
still splits the two contracts correctly.
:::

Depending on `orders` — never the reverse — is what keeps the graph acyclic. `orders` already has
`payments` and `cart` depending on it the same way; this module reuses `orderTaxBreakdown`
(`orders/domain/tax.ts`) for its own VAT arithmetic rather than re-deriving EN 16931's BR-CO-17
rounding rule ([VAT rounding](#vat-rounding-and-the-net-unit-price)) by hand a second time, and reads the order once, through `orderService.getById`, for
the auth-scoped download routes. `orders` itself carries no import of, and no wiring for, this
module at all — the one thing it knows is `paidAt` (`orders/model.ts`), stamped in the same write
that moves an order to `paid`, which is the proxy `orders`' own `actions.invoice` flag and
hard-delete refusal read instead of asking this module whether the freeze actually landed.

## Issuing a document

Three domain-event listeners, `module.ts`'s whole `subscribe()`, are the ONLY way either document is
ever created. No route requests one into existence. The third, `order.billing_corrected`, cancels
and reissues an invoice: see [Correcting the buyer](#correcting-the-buyer). An order with no lines gets no invoice: there is
nothing to invoice, and `issueInvoice` answers nothing for it.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 55}}}%%
flowchart LR
    O["orders: pending → paid"] -. "order.status_changed" .-> I["issueInvoice"]
    P["payments: a refund settles"] -. "payment.refunded" .-> C["issueCreditNote"]
    B["orders: staff correct the buyer"] -. "order.billing_corrected" .-> X["correctInvoice"]
    X --> ID
    X --> CD
    I --> ID[("Invoice")]
    C --> CD[("CreditNote")]
    ID -. "reversed by" .-> CD

    classDef entry fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef own fill:#ede9fe,stroke:#7c3aed,color:#111827;
    class O,P,B entry;
    class I,C,X,ID,CD own;
```

**No invoice, no note, on purpose.** Money that never paid for a sale (a late payment on a cancelled
order, an amount mismatch) has no invoice and gets no credit note: there was no supply to reverse
(VAT Directive Art. 2(1)(a) and 65, CJEU C-419/02 BUPA). The other way to miss an invoice is a dead
invoice event (the outbox parks it after its last attempt, and a refund meanwhile skips its note).
Reviving that event is complete: after the invoice, `creditSettledRefunds` asks `payments` for the
order's settled refunds (`paymentService.settledRefundPayloads`, oldest settlement first) and issues
one note each. `refundId` is unique, so a repeat issues nothing twice.

`issueInvoice` (`services/issue-invoice.ts`) freezes: the order's own lines (title, quantity,
frozen unit price, frozen VAT rate, frozen rate type), the VAT breakdown `orderTaxBreakdown`
computes from them, the order's own `billingAddress` as the Art. 226 buyer address (every checkout
order carries one, chosen at checkout — "same as shipping" by default, so a digital-only order,
which has no ship-to address at all, is still invoiced to someone), the seller's own identity (`operatorIdentity()` from the [`site`](./site.md#operator-identity) module), and the order's own frozen
`currency`/`orderNumber`/`locale`.
`issueCreditNote` (`services/issue-credit-note.ts`) freezes one credit note per REFUND
(`PAYMENT_REFUNDED` carries `refundId`, this refund's `amount`, `full`, and — for a return — the
`goods` it pays back). A full refund mirrors the invoice it corrects wholesale. A partial one
carries only the refunded share: `src/modules/invoicing/domain/credit-shares.ts` spreads the
amount over the invoice's VAT rates, one line per rate, and the VAT is extracted the way the
invoice's own was — so the credit note reconciles to the cent and only ever names rates the
invoice charged. What each rate weighs depends on the refund:

| Refund                                              | Weights                                                                                                                  | Why                                                                                                     |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| For specific goods (a return)                       | the returned lines at their own rates (matched by `productId`), plus the refunded delivery split as the invoice split it | VAT Directive Art. 90: the goods that came back reduce the taxable amount at the rate they were sold at |
| Tied to no goods (goodwill, cancellation remainder) | every rate, by what it collected                                                                                         | the pro-rata rule for a price reduction across a mixed-rate invoice                                     |

A handling deduction, or an earlier partial refund that left less to return, makes the refund
smaller than its goods: the weights then split what was actually refunded. An order
refunded in parts therefore has several credit notes; `refundId` is unique, which is what makes a
redelivered event issue nothing twice.

A refund made in the provider's own dashboard is imported by `payments` as a settled refund of reason
`external`, so it gets a credit note like any other (no lines: the note splits pro rata).

Both are idempotent the same way: a unique index (`model.ts`: invoices on `orderId` while `status` is
`issued`, credit notes on `refundId` where there is one) is what actually guarantees "at most one", not the listener's own read-then-insert — a redelivered event, or two
writers racing the same order, both attempt the insert. The number is allocated and the document
inserted in one transaction, so the loser's duplicate-key error aborts it, the number goes back to
the counter, and the loser reads the row the winner wrote (`services/issue-invoice.ts`). The two
series therefore have no gaps (VAT Directive Art. 226(2); a credit note is an invoice in law,
Art. 219), unlike `orderNumber`, which is a label (`orders/services/order-numbering.ts`).

The number's year is the year of the document's own `issuedAt` on the shop's calendar
(`NODE_SHOP_TIMEZONE`, [orders](./orders.md#configuration)), taken from the very instant that is stored,
so a sale at 00:30 on 1 January in Rome starts the new series instead of ending the old one. The
zone is frozen on the document as `timezone`, next to `issuedAt`, and the printed date is rendered
from it, never from today's setting: a legal document reads the same day on every render, whatever
`NODE_SHOP_TIMEZONE` says later. A credit note carries its invoice's zone.

`invoicingService.moneyBuckets` sums invoices and credit notes per currency and shop-local bucket by
`issuedAt` (indexed). It is where every money figure of [`stats`](./stats.md) comes from: the
documents are frozen and dated, and carry the VAT and shipping split a payment's refund does not.

A listener failure is logged by `emitDomainEvent` and never rolls back the write that triggered
it: an order that reached `paid` stays `paid` whether or not its invoice freeze succeeded, so an
invoice can be missing, but a number is never skipped.

## Correcting the buyer {#correcting-the-buyer}

An invoice is a numbered legal record and is never edited. When staff correct who an order is
invoiced to (`PUT /orders/{id}/billing-address`, [orders](./orders.md#correcting-the-billing-address)),
the invoice is cancelled and issued again: the law treats a change to an invoice as a new document that
points back to the old one (VAT Directive Art. 219), and in Italy that is a credit note for what is still
invoiced and then a new invoice (DPR 633/72 art. 26). No money moves.

`orders` writes the address and announces `order.billing_corrected` through the outbox, in the same
transaction. `correctInvoice` (`services/correct-invoice.ts`) reacts, in one transaction:

1. a credit note with `reason: correction`, no `refundId`, carrying the OLD buyer, since it reproduces
   what it cancels and prints "this credit note cancels invoice N";
2. the old invoice flips to `status: corrected`;
3. a new invoice with the same figures, the corrected buyer (and VAT number) and today's seller;
4. an `invoice_corrected` row on the order's timeline.

| Situation                                 | What happens                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No invoice yet (an unpaid order)          | Nothing. The future invoice freezes the corrected address.                                                                                                                                                                                                                                                        |
| Nothing credited yet                      | The credit note and the new invoice copy the invoice exactly.                                                                                                                                                                                                                                                     |
| Partly refunded already                   | Only what is still invoiced is cancelled and reissued: the invoice minus its credit notes, per VAT rate (`domain/remainder.ts`). The new invoice is one line per rate, titled "Remainder of invoice N (goods as listed there), after credit notes M1, M2", since a line must say what was supplied (Art. 226(6)). |
| Already fully credited                    | Nothing is issued: there is nothing left to cancel. The order's address still changes.                                                                                                                                                                                                                            |
| A later refund                            | Credits the LIVE invoice (`findInvoiceForOrder` reads `status: issued`).                                                                                                                                                                                                                                          |
| Two corrections                           | Two pairs of documents; only the last invoice is live.                                                                                                                                                                                                                                                            |
| Order with no billing address (a walk-in) | The credit note has no buyer block; the new invoice gets one.                                                                                                                                                                                                                                                     |

**One live invoice per order.** The unique index on `orderId` is partial, on `status: 'issued'`. A
partial index accepts only positive filters, which is why the live invoice is marked `issued` and
not "not cancelled". The credit notes' `refundId` index is partial on `refundId` existing, so a
refund-less correction does not collide with another.

**A refund settling at the same moment.** What is still invoiced is read inside the correction's transaction, and
a refund's credit note re-reads its invoice in its own (`status: issued`). Both write the credit-note counter, so
the two conflict and the loser runs again: a correction then sees the refund's credit note and cancels only the
rest, and a refund that finds its invoice already cancelled throws, so the outbox retries it against the new one.
The same money is never credited twice.

**At-least-once.** The outbox may deliver the event twice, and a second delivery would burn two numbers of a
gap-free series. The event's id is stored on the credit note as `correctionKey`, behind a partial
unique index: the repeat aborts its transaction, gives both numbers back, and reads the first one's
row. A correction that finds its invoice already cancelled by another throws, so the outbox retries
it against the newer invoice.

The buyer's VAT number lives on the order's billing address and on the invoice's buyer block, both
encrypted like the rest of the address (`reencrypt` covers it). The shared checkout schema is not
touched: a business buyer at checkout, with a VIES check and reverse charge, is a separate follow-up.

::: warning Deploy
The index on `invoices.orderId` changed from unique to partial-unique, and two credit-note indexes
became partial: run `npm run db:sync` on each database. Invoices issued before this change have no
`status`: reseed pre-release databases.
:::

## Downloading a document

`GET /orders/{id}/invoice` and `GET /orders/{id}/credit-notes/{creditNoteId}` render on the request
thread and stream the bytes back (`GET /orders/{id}/credit-notes` lists an order's credit notes as
JSON, so a client can pick one): `200` once the document exists, `404` otherwise (`ORDER_INVOICE_NOT_ISSUED` /
`ORDER_CREDIT_NOTE_NOT_ISSUED`) — for an order that has not reached the fact yet, or because the
freeze failed (see above). Never re-rendered from live config: every render reads the SAME frozen row, byte for
byte, run through the same EJS template (`src/modules/invoicing/templates/documents/invoicing.document.ejs`) every
time.

**Staff downloads are audited.** A staff download of either PDF records `admin.invoice.viewed` /
`admin.credit_note.viewed`, under the document's row id (the two number series both restart at 1
each year). The owner's own download records nothing.

**Credit notes need the money, not only the order.** A credit note carries the refund amount and the billing
address, so staff other than the buyer must hold `display:Payment` as well as the order read: the warehouse
packs everyone's order and is refused the refund list for the same reason, so for it the credit-note list is
empty and a download answers `404 ORDER_CREDIT_NOTE_NOT_ISSUED` (a stranger gets `ORDER_NOT_FOUND`), with a `security.forbidden` audit row.

```mermaid
flowchart TD
    D["GET …/invoice or …/credit-notes/{id}"] --> S{"stored copy?"}
    S -- "yes" --> R["stream the file"]
    S -- "no" --> Q{"render slot free,<br/>or room in the queue (10)?"}
    Q -- "no" --> B["503 + Retry-After<br/>(nothing started)"]
    Q -- "yes" --> C["Chromium render<br/>(30 s total, then killed)"]
    C --> W["write tmp/storage/documents<br/>(temp file + rename)"]
    W --> R
```

**Rendered on the first download, then kept.** An invoice nobody opens costs no Chromium and no
disk. The PDF is written to a private store (`NODE_DOCUMENT_STORE_PATH`, owned by this module's `providers/document-store.ts`, outside the public
directory) and streamed from there for `NODE_INVOICE_PDF_RETENTION_DAYS` (30); the nightly
`reap:invoice-pdfs` deletes files past the window by modification time. `0` stores nothing.

- **Not the record.** The frozen invoice data in Mongo is the legal record; the file is a
  regenerable copy, so it is not backed up. A PDF rendered again after its file was reaped follows
  the CURRENT template: a template change can change how an old invoice looks, never the numbers.
- **A store that fails never fails the download:** an unreadable or unwritable file falls back to
  rendering, with a log line.
- **Plaintext on disk, accepted in writing:** the file holds personal and financial data and is not
  encrypted, like the Mongo data files; at-rest protection is the host's
  ([Secrets at rest](../understand/defences/crypto-and-secrets.md#secrets-at-rest)).
- **Bounded renders.** At most two Chromium processes run at once; up to 10 more renders wait; the
  11th is refused at once with `503` and `Retry-After`, because an unbounded queue is memory and
  held connections a burst can grow at will. One render has 30 seconds in all (launch, load,
  print): past it the browser is closed and the slot freed, and a hung Chromium cannot hold every
  render behind it.

## How the PDF looks {#the-pdf}

One template prints both documents (`templates/documents/invoicing.document.ejs`, plus
`invoicing.document.vat-table.ejs` for the two rate-grouped breakdowns). The design is the
Material look the PHP twin prints: the guebbit logo, `#00838f` for text and `#00bcd4` for bars only.

- **Portable on purpose.** CSS 2.1, tables for layout, no web fonts, no script. It prints the same in
  Chromium here and in Dompdf in the twin.
- **The logo travels inside the HTML.** `templates/documents/logo.svg` is read once and passed as a
  `data:` URI, because the renderer refuses every request that is not a `data:` one
  ([PDF pipeline](../understand/email-and-rendering.md#pdf-pipeline)). The guebbit logo stays: the
  user approved the look as it is, so a deployment swaps the file.
- **Backgrounds are printed** (`printBackground: true` in `providers/pdf.ts`): the notice banner,
  the category chips and the totals card are all backgrounds.
- **A credit note** shares the template. Its reversal notice ("reverses invoice N" / "cancels
  invoice N") prints as a tinted banner under the header; an invoice never has one.
- **Every legal field stays:** number, issue date, order number, seller legal name, address and VAT
  number (or "not configured"), the buyer's name, address and VAT number, per line description,
  quantity, unit price excl. VAT, net, rate, EN 16931 category, VAT and total, shipping by rate, the
  VAT summary and the three totals. The footer repeats seller, VAT number and document number on
  every page; it is Chromium's own page footer (`footerTemplate`), because a footer inside the HTML
  prints on a page of its own.
- **Old files keep the old look.** A stored PDF is not re-rendered until it is reaped after
  `NODE_INVOICE_PDF_RETENTION_DAYS`; a regenerated one follows the new template.

## The e-invoicing port

`providers/index.ts` declares `EInvoicingProvider`, shaped after `payments/providers` (one
interface, one shipped implementation, an env var choosing between them): `pdf`
(`providers/pdf.ts`) is the only one this boilerplate ships, rendering through the
EJS + Puppeteer pipeline (`renderHtmlToPdf`, from [`browser`](./browser.md)). `render` returns the PDF bytes the buyer downloads,
and must be a pure render: it runs again on every download that finds no stored copy (always, with
`NODE_INVOICE_PDF_RETENTION_DAYS=0`). The contract, the routes and the controllers are PDF-only.
Italy's SdI and the EU's Peppol network are integrations, not built here: both transmit a
structured document to a third party and get back a delivery outcome. That is a separate one-time
step at issue (`services/issue-invoice.ts`, `issue-credit-note.ts`), designed by the first adapter.

## The order timeline

Issuing an invoice writes `invoice_issued` (`invoiceId`, `number`) and a credit note
`credit_note_issued` (`creditNoteId`, `number`, `refundId`) on the order's
[timeline](./orders.md#the-timeline), in the same transaction as the document. The race's loser
aborts both, so each document leaves exactly one row. A correction writes one `invoice_corrected`
(`invoiceId`, `number`, `creditNoteId`, `creditNoteNumber`), visible to the buyer, who is the one
holding the documents.

## Configuration

| Variable                             | Default                 | Meaning                                                                                                     |
| ------------------------------------ | ----------------------- | ----------------------------------------------------------------------------------------------------------- |
| `NODE_EINVOICING_PROVIDER`           | `pdf`                   | Which e-invoicing provider renders a document — see above                                                   |
| `NODE_INVOICING_RATE_LIMIT_MAX`      | —                       | Per-account budget: see [the rate-limit budgets](../understand/security.md#the-rate-limit-budgets)          |
| `NODE_INVOICE_PDF_RETENTION_DAYS`    | `30`                    | Days a rendered PDF is kept for the next download; `0` stores nothing                                       |
| `NODE_INVOICE_BUYER_RETENTION_YEARS` | `10`                    | Years after the end of the issue year that the buyer block stays on a document; see [Retention](#retention) |
| `NODE_DOCUMENT_STORE_PATH`           | `tmp/storage/documents` | Where those PDFs live — private, plaintext, regenerable; mount a volume                                     |

The seller's identity (legal name, VAT number, address) is [`site`'s](./site.md#operator-identity), and
this module requires `NODE_LEGAL_NAME`, `_STREET`, `_CITY`, `_ZIP` and `_COUNTRY` at boot (`site` leaves them
optional): the withdrawal notice prints it too, and `orders` cannot import this module. Every getter is read fresh
per call, so a correction needs no restart. It reaches only the documents issued after it: an
invoice keeps the seller it was issued with, and a credit note copies the invoice's.

## Retention

The numbered document is the tax record; the buyer on it is not needed forever. The nightly
`reap:invoices` blanks an invoice's or credit note's buyer block once
`NODE_INVOICE_BUYER_RETENTION_YEARS` (10) years have passed, counted from the end of the issue
year in the document's frozen time zone. A credit note runs on its own issue date.

- **Blanked:** `billingAddress` is unset and `buyerErasedAt` is set. The PDF prints one line saying
  the buyer's data was removed after the legal period.
- **Kept:** the number, dates, seller, lines, every amount, `orderId`, and a credit note's link to
  its invoice. Stats and the numbering series are unaffected.
- **Cached PDF:** `removeDocument` deletes `invoice-<id>.pdf` / `credit-note-<id>.pdf` at once,
  instead of waiting for `reap:invoice-pdfs`.
- **Idempotent:** a document without a buyer block is not a candidate, so a second run finds
  nothing, and `reencrypt` already skips it.

The rule and the reasoning are in [Invoices: the tax clock](../understand/data-retention.md#invoices-the-tax-clock).

## VAT rounding and the net unit price

Two rules, both from the law rather than taste, both decided once in `orders/domain/tax.ts`.

- **VAT is rounded once per rate** (EN 16931 BR-CO-17). Each rate's taxable total — goods AND its
  share of shipping — has its VAT extracted and rounded a single time. It is never the sum of
  per-line rounded amounts: three 0.10 lines at 22% owe `round(0.30 x 0.22/1.22)` = 0.05, where
  rounding each line first would bill 0.06.
- **Amounts are decimal text.** `grandTotal` of an invoice, a credit note and the export is a string at the currency's places (`"105"` JPY); a credit note's `taxSummary` rows are padded the same way. Rates stay numbers.
- **The printed unit price is net** (VAT Directive Art. 226(8): "the unit price exclusive of
  VAT"). The frozen `unitPrice` stays what the customer was charged (gross); the document divides
  the rate back out and prints it with two places beyond the currency's own, because a net price is
  rarely a whole cent (19.90 at 22% is 16.3115).

```mermaid
flowchart LR
    G["gross per line<br/><i>price x quantity</i>"] --> R["per rate:<br/>goods + shipping share"]
    R -->|"extract + round ONCE"| T["rate's VAT"]
    T -->|"apportion, by gross"| SG["goods VAT / shipping VAT"]
    SG -->|"apportion, by gross"| L["each line's VAT"]
```

Prices are gross, so the extraction is `gross x rate / (1 + rate)`, not `net x rate`. Each rate's
`net + VAT` therefore equals what was charged to the minor unit, and the line figures, the
per-rate rows and the totals add up exactly — `apportion` hands leftover minor units to the
largest weight. The line rows on a printed document are re-derived from the frozen
`taxSummary` and `shippingByRate` (`lineTaxFromRateTotals`), so a stored invoice needs no new
field.

Credit notes follow the same rule: a full refund mirrors the invoice's frozen figures; a partial
one is split across the rates of what it pays back, and each rate's share has its VAT extracted and rounded
once (`services/credit-breakdown.ts`). Several partial notes each round their own share, so their
VAT can differ from the invoice's by a minor unit in total; every document is self-consistent.

## Per-rate VAT, and where shipping's own split goes

`orders/domain/tax.ts`'s `orderTaxBreakdown` answers three questions from the same pass over an
order's frozen lines, not three separate ones:

- **Per line** (`lines[]`) — goods only, what `netTotal` sums. `taxTotal` does not stay goods-only:
  it folds in shipping's own apportioned tax on top of the lines' — see `shippingNetAmount`/
  `shippingTaxAmount` below for the goods/shipping split `netTotal` keeps but `taxTotal` doesn't.
- **Shipping's own split** (`shippingNetAmount`/`shippingTaxAmount`) — delivery carries no VAT
  rate of its own; it is taxed as ancillary to what it delivers, apportioned pro-rata across the
  lines by their own gross value (`apportion`, the same "remainder to the largest weight" rule
  `domain-primitives/money.ts` has), then taxed at _each line's own rate_. Two lines at different rates
  split shipping's cost between them and pay two different amounts of tax on their own halves.
- **Per rate** (`taxSummary[]`) — one row per DISTINCT rate charged on the order, goods and
  shipping folded into the same row, since shipping was never a rate of its own to begin with.
  This is what an invoice actually has to print: a customer does not care which line shipping's
  22%-taxed share came from, only that the 22% column reconciles.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 40}}}%%
flowchart LR
    L1["line @ 22%"] --> R22["taxSummary<br/><i>rate 0.22</i>"]
    L2["line @ 10%"] --> R10["taxSummary<br/><i>rate 0.10</i>"]
    S["shippingCost"] -->|apportion, by gross value| SA["share @ 22%"] --> R22
    S -->|apportion, by gross value| SB["share @ 10%"] --> R10

    classDef row fill:#dcfce7,stroke:#16a34a,color:#111827;
    class R22,R10 row;
```

VAT is rounded ONCE per rate, on that rate's whole gross total (EN 16931 BR-CO-17), and only then
split down to shipping and lines by the same `apportion` rule. Summing per-line rounded amounts
would drift: three 0.10 lines at 22% carry 0.05 of VAT, not 0.06. The order response and the
invoice call the same function, so they cannot disagree.

Reconciliation is exact, in integer minor units, never approximated: summed `taxSummary.netAmount`
is `netTotal + shippingNetAmount`, summed `taxAmount` is `taxTotal`, and summed `grossAmount` is
the order's own `totalPrice` — `orders/tests/unit/tax.test.ts` asserts both reconciliations with a
fixed multi-rate, multi-line example each, not a single hand-picked total.

The invoice needs a fourth shape `orderTaxBreakdown` also returns but the wire contract never
sees: `shippingByRate`, shipping's slice of `taxSummary` broken back OUT per rate — "shipping,
taxed at 22%: €4.10 net, €0.90 tax" as its own printed row. `model.ts` does not copy it onto a
serialized order. `invoicing`'s `issue-invoice.ts` and `services/credit-breakdown.ts` call
`orderTaxBreakdown` and freeze `shippingByRate` onto the invoicing document; `emails.ts`, `render.ts`
and `domain/credit-shares.ts` read it from there.

## VAT category codes

EN 16931's category codes distinguish a 0%-rated line (`Z`) from an exempt one (`E`) — a
distinction `products`' `taxClass` enum (`reduced`/`zero`) alone cannot make, since `zero` covers
both reasons. `products`' `rateType` (`standard`/`zero_rated`/`exempt`) says which, frozen onto the
order line the same way `taxClass` resolves into `taxRate` — but copied AS IS rather than resolved,
since there is no numeric form for a reason code to become.

- **Where it lives.** `taxCategoryCode()`, `emails.ts` — the only place a code is decided.
- **Rule.** `taxRate !== 0` → `S`. Otherwise `rateType === 'exempt'` → `E`, else `Z`.
- **Printed.** The per-line VAT table only (`invoicing.document.vat-table.ejs`'s `category`
  column). The shipping and per-rate summary tables stay grouped by rate alone — see the
  per-category summary gap below.
- **Not covered.** A reduced, non-zero rate always prints `S`. EN 16931 has its own code for that
  too, out of scope here.

## What this module deliberately does not do

- **A per-category VAT summary.** The summary and shipping tables above group by decimal rate
  alone, so a rate carrying both a zero-rated and an exempt line folds into one 0% row instead of
  two. Splitting those tables by (rate, category) is a bigger rework than adding the per-line code
  above — left for later.
- **A render cache.** The PDF store above already keeps the rendered file. The document is
  immutable once issued, so there is no correctness reason for a shorter-lived cache on top.

## Read next

- [`orders`](./orders.md) — the order this module reads, and the `paidAt`/`actions.invoice` proxy it keeps instead of a live dependency
- [`payments`](./payments.md) — the fake payment provider port this module's own `EInvoicingProvider` is shaped after
- [`addresses`](./addresses.md) — the `/account`-sharing precedent this module's `/orders`-sharing routes follow
- [Adding & Removing a Module](../build/module-lifecycle.md) — the deletability procedure
