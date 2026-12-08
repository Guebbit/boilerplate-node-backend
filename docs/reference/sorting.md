---
type: reference
audience: [anyone]
---

# Sorting a List

Every paged list can be ordered by the server, so "sort by title" orders the **whole** list
and not just the ten rows on screen. One parameter, one grammar, everywhere.

|                    | Standard                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------ |
| The grammar        | [JSON:API sorting](https://jsonapi.org/format/#fetching-sorting) — `sort=-createdAt,title` |
| The query encoding | OpenAPI `style: form`, `explode: false` — a comma-separated list                           |

## The rule

|                          |                                                                                                                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Parameter                | `sort` — in the query of `GET /x` **and** in the body of `POST /x/search`                                                                                                                                    |
| Query form               | `?sort=-createdAt,title` — comma-separated; a repeated key (`?sort=a&sort=b`) is accepted too                                                                                                                |
| Body form                | `{ "sort": ["-createdAt", "title"] }` — one token per item, exactly as sent                                                                                                                                  |
| Direction                | `field` ascending, `-field` descending                                                                                                                                                                       |
| Several fields           | the earlier one ranks first; the cap is the enum's `maxItems` (3 for most resources, 2 for a few narrow ones)                                                                                                |
| Absent or blank          | the resource's default order, newest first (a list that takes `sort`; a fixed-order list has no `sort` at all, see below). Blank means absent on the **query only** (`?sort=`); a blank body `sort` is a 422 |
| A repeated field         | the first mention wins: `title,-title` sorts by title ascending                                                                                                                                              |
| A CSV inside a body item | **422** — only the query string is split on commas                                                                                                                                                           |
| A field outside the list | **422** — the contract enum refuses it                                                                                                                                                                       |

Only the sort grammar is borrowed from JSON:API. The rest of that specification is not adopted:
there is no `data`/`included` envelope, errors are RFC 9457 problem documents, and the media type
stays `application/json` rather than `application/vnd.api+json` (Zalando #172: use standard media
types). Borrowing one idea from a specification does not oblige a service to follow the rest.

Ties always end on the id, so page 2 never repeats or skips a row of page 1. Text fields compare
case-insensitively (`Apple` before `banana`). A list ordered by a text field (a chosen sort, or a
fixed text order) also ignores case in a text filter matched whole, and in
its total. Under any other order a text filter matched whole is compared as written, unless its
field has its own rule.

## Who can be sorted, by what

The list is an **enum per resource** in that module's `openapi.yaml` (`NoteSort`). It is a whitelist on purpose: an unindexed or derived field
would let a stranger ask for a collection scan.

The fields are the enum's values; they are not copied here.

## Lists with one fixed order

A paged list with no `sort` has ONE order, and says so in its 200 description. That is allowed
only when the order is why the screen exists, never for records staff manage (those take `sort`).

A project with no such list has nothing to do. One that adds one (a log, a dictionary) writes its kind at the end of the list's 200 description, as `(a log, so no `sort`)`, so a client reader knows why it has no `sort`. Nothing checks it.

## How it flows

```mermaid
flowchart LR
    Q["GET ?sort=-createdAt,title"] --> D["readInput csvLists<br/>query only: split on commas, blank = absent"]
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
