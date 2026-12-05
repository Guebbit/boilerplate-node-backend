---
type: reference
audience: [anyone]
---

# Sorting a List

Every paged list can be ordered by the server, so "sort by price" orders the **whole** catalogue
and not just the ten rows on screen. One parameter, one grammar, everywhere.

|                    | Standard                                                                               |
| ------------------ | -------------------------------------------------------------------------------------- |
| The grammar        | [JSON:API sorting](https://jsonapi.org/format/#fetching-sorting) — `sort=-price,title` |
| The query encoding | OpenAPI `style: form`, `explode: false` — a comma-separated list                       |

## The rule

|                          |                                                                                                                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Parameter                | `sort` — in the query of `GET /x` **and** in the body of `POST /x/search`                                                                                                                                    |
| Query form               | `?sort=-price,title` — comma-separated; a repeated key (`?sort=a&sort=b`) is accepted too                                                                                                                    |
| Body form                | `{ "sort": ["-price", "title"] }` — one token per item, exactly as sent                                                                                                                                      |
| Direction                | `field` ascending, `-field` descending                                                                                                                                                                       |
| Several fields           | the earlier one ranks first; the cap is the enum's `maxItems` (3 for most resources, 2 for `PaymentSort`, `ReturnSort` and `WebhookSubscriptionSort`, 5 for `OrderSort`)                                     |
| Absent or blank          | the resource's default order, newest first (a list that takes `sort`; a fixed-order list has no `sort` at all, see below). Blank means absent on the **query only** (`?sort=`); a blank body `sort` is a 422 |
| A repeated field         | the first mention wins: `price,-price` sorts by price ascending                                                                                                                                              |
| A CSV inside a body item | **422** — only the query string is split on commas                                                                                                                                                           |
| A field outside the list | **422** — the contract enum refuses it                                                                                                                                                                       |

Only the sort grammar is borrowed from JSON:API. The rest of that specification is not adopted:
there is no `data`/`included` envelope, errors are RFC 9457 problem documents, and the media type
stays `application/json` rather than `application/vnd.api+json` (Zalando #172: use standard media
types). Borrowing one idea from a specification does not oblige a service to follow the rest.

Ties always end on the id, so page 2 never repeats or skips a row of page 1. Text fields compare
case-insensitively (`Apple` before `banana`). A list ordered by a text field (a chosen sort, or a
fixed text order such as locale entries) also ignores case in a text filter matched whole, and in
its total. Under any other order a text filter matched whole is compared as written, unless its
field has its own rule.

## Who can be sorted, by what

The list is an **enum per resource** in that module's `openapi.yaml` (`ProductSort`, `UserSort`,
`OrderSort`, `PaymentSort`, `TaskSort`, `NoteSort`, `WebhookSubscriptionSort`, `ReturnSort`, `ApiKeySort`). It is a whitelist on purpose: an unindexed or derived field
would let a stranger ask for a collection scan.

The fields are the enum's values; they are not copied here. Three things the enums alone do not say:

- Orders: `totalPrice` is derived, not a column, so it is not sortable.
- Payments: a payment with no bank-transfer deadline counts as the earliest under `payBy`.
- API keys: a key never used has no `lastUsedAt`.

## Lists with one fixed order

A paged list with no `sort` has ONE order, and says so in its 200 description. That is allowed
only when the order is why the screen exists, never for records staff manage (those take `sort`).

| Kind       | Order                    | Lists                                                                                                                                                                                       |
| ---------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| log        | newest first             | webhook deliveries · audit logs · observability audit · stock movements · refunds · an order's timeline                                                                                     |
| queue      | by urgency, index-backed | inventory levels (scarcest first) · preorder allowances (most outstanding first) · preorder fulfillment orders (earliest expected first) and their product summary (earliest promise first) |
| dictionary | natural key, ascending   | locale entries (both the language's and one app's)                                                                                                                                          |

The kind is also written at the end of the list's 200 description, as `(a log, so no `sort`)`,
`(a queue, …)` or `(a dictionary, …)`. Nothing checks it: it is written down so a client reader
knows why a list has no `sort`.

## How it flows

```mermaid
flowchart LR
    Q["GET ?sort=-price,title"] --> D["readInput csvLists<br/>query only: split on commas, blank = absent"]
    B["POST body sort: [...]"] -->|"taken as sent"| S["createSearchController"]
    D --> S
    S --> Z["Zod schema from the contract<br/>enum refuses unknown tokens: 422"]
    Z --> R["repository.search<br/>resolveSort through searchable.sortable"]
    R --> M["Mongo sort + id tiebreak<br/>a text column: collation strength 2,<br/>page and count alike"]
```

## Adding a sortable field

1. Add the token (and its `-` twin) to the module's `*Sort` enum in its `openapi.yaml`.
2. Add `wireField: 'mongoPath'` to the repository's `searchable.sortable`.
3. `npm run regenerate`. Nothing else: the controller, the cache key and the frontend's types
   follow from the contract.

The pieces live in `src/infrastructure/http/request.ts` (`parseFormCsvList`, the query decode) and
`src/infrastructure/persistence/search.ts` (`resolveSort`, and `withTiebreaker`, which closes every
paged sort with `_id` — `findAll` applies it, so a caller's own sort needs no tiebreaker of its own).
