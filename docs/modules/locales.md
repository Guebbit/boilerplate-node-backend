---
type: concept
audience: [developer]
---

# locales

Language discovery and the API's own message dictionary.

::: tip At a glance
**Owns** — which languages this deployment speaks, and the runtime overrides layered over the bundled copy.
**Depends on** — nothing. No sibling imports it: a module that lists languages (the sitemap, where it exists) reads the served-language list in `@infrastructure/i18n`, which this module's writes refresh.
**Breaks if you change** — the `app` field. It decides which of two dictionaries a row patches.
:::

## Its neighbourhood

<!-- module-graph:locales:start -->

_Nothing reaches `locales` and it reaches nothing — no imports either way, no events either way. Deleting it takes one folder and this page, and no other page changes._

<!-- module-graph:locales:end -->

## Who can do what

Every rule this module declares and who holds it, role by role. The rule is what a route guard asks for; the set is what a role lists.

<!-- permissions:start -->

| Rule                 | Set                     | `guest` | `unverified` | `customer` | `manager` | `support` | `editor` | `moderator` | `admin` | `operator` | Credential | What it lets them do                                                                                                                                                                                                           |
| -------------------- | ----------------------- | ------- | ------------ | ---------- | --------- | --------- | -------- | ----------- | ------- | ---------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `read:Locale`        | `LocaleStorefront`      | ✅      | ✅           | ✅         | ✅        | ✅        | ✅       | ✅          | ✅      | —          | ✅         | Read active locales and their dictionaries — the storefront's own view.                                                                                                                                                        |
| `readAll:Locale`     | `LocaleDisplay`         | —       | —            | —          | ✅        | —         | ✅       | —           | ✅      | —          | ✅         | Read every locale regardless of publish state — what staff need to see a draft language.                                                                                                                                       |
| `create:Locale`      | `LocaleManagement`      | —       | —            | —          | ✅        | —         | ✅       | —           | ✅      | —          | ✅         | Add a locale.                                                                                                                                                                                                                  |
| `update:Locale`      | `LocaleManagement`      | —       | —            | —          | ✅        | —         | ✅       | —           | ✅      | —          | ✅         | Change a locale or one of its entries.                                                                                                                                                                                         |
| `delete:Locale`      | `LocaleManagement`      | —       | —            | —          | ✅        | —         | ✅       | —           | ✅      | —          | ✅         | Remove a locale or one of its entries.                                                                                                                                                                                         |
| `read:Translation`   | `TranslationDisplay`    | —       | —            | —          | ✅        | —         | ✅       | —           | ✅      | —          | ✅         | Read an entity's translated fields, in the admin shape (every locale at once).                                                                                                                                                 |
| `update:Translation` | `TranslationManagement` | —       | —            | —          | ✅        | —         | ✅       | —           | ✅      | —          | ✅         | Write an entity's translated fields. Never grants a write on the entity itself — that is `update:Product`, and the two are stacked on the product write route precisely so one alone cannot turn a rewording into a repricing. |

✅ held · `own` only the caller’s own rows · ⚡c / ⚡s needs a freshly proved session (critical / sensitive) ·
Credential: ✅ when an API key or a personal token can hold the rule, ✅ not `kind` when that kind cannot, — when none can (a tier without a credential module makes none). Generated from the rules and sets in
`src/modules/*/authorization.yaml` and the roles in `shared/rules/authorization-roles.generated.yaml`, asked of the
evaluator — [Authorization](../understand/authorization.md) explains the model.

<!-- permissions:end -->

## The story

This is the subtlest module in the repo, and almost all of the subtlety is one distinction.

**There are two tiers, and they never merge.**

_Tier 1 is the API's own copy_ — `shared/locales/*.json` plus every module's `locales/` folder, loaded
into i18next at boot. It is what `t()` resolves, what decides `Content-Language`, and it stays on
the filesystem permanently. It exists so a client can render copy _when no response arrives_, and
putting it behind a database would make it unavailable in exactly the outage it was created for.

_Tier 2 is the overrides_ — the two collections this module owns, edited at runtime by people who do
not open a code editor. One row per `(locale, app, key)`, and `app` says which dictionary it
patches — a keyspace, not a customer: `NODE_LOCALE_APP_BACKEND`/`_FRONTEND` name the two this
deployment starts with, and `NODE_LOCALE_APPS_EXTRA` may add more frontend ones (a mobile app, a
kiosk) that share the same rows and never collide with each other's keys:

| App kind   | Served by                           | Merged where                                                         |
| ---------- | ----------------------------------- | -------------------------------------------------------------------- |
| `frontend` | `GET /locales/:locale/messages`     | the frontend, over what it bundles, key by key                       |
| `backend`  | nothing — never leaves this service | layered over tier 1 at boot, on a timer, and after every admin write |

::: warning Both halves are overrides, never dictionaries
Neither side may introduce a key its files do not already define and expect it to render. **The
files decide what exists; the rows decide what it says.**
:::

::: warning A language in the database is served, and the API's own words fall back
A language registered as a row and switched on is **served**: a request in it is answered in it,
with its translated text, its search and its own `Content-Language`
([one language per request](../understand/i18n.md#one-language-per-request)). The API has no wording of
its own in it until a file is deployed, so each message falls back to the default language, one key
at a time. `GET /locales` reports `apps` per language rather than a bare list of tags, so "does the
API have its own Spanish words" (the backend app) and "may I download a Spanish dictionary" (a
frontend app) stay two questions. The seeded scenario (`scenarios/locales.ts`) registers `es` with
no `shared/locales/es.json` behind it precisely so the answers really are _no_ and _yes_. <!-- doc-paths:ignore -->
:::

One language has one shape. `GET /locales` lists it, `GET /locales/{locale}` reads it, and
`POST`, `PUT`, `PATCH`, `activate` and `deactivate` answer it: the `Language` schema, a merge of both
tiers. A language that is only a deployed file reads as `200` with `source: static`, no `id` and no
timestamps, every `actions` flag `false`. The deployed message file is a sub-resource,
`GET /locales/{locale}/dictionary`.

Nothing here is awaited on the request path. Mongo down, a language half-translated, a malformed
key — the worst outcome is one endpoint failing and the overlay going stale, while every other
response still resolves its copy from the files.

### A draft language

`active: false` keeps a language's TEXT off the public surface. A write into it is accepted
(`200`) and stored, never served: Shopify, WPML and Polylang let an editor translate before
publishing, and none refuses the write. A tag this deployment has no language for is a `422`.

| Path                                                                               | A switched-off language                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An entity's translated text on a read                                              | Not served: the product's own (default-language) text answers. Only the languages that are on are read (except to staff [previewing it](#previewing-a-draft))                                                                                                                                                                                                                                                 |
| Free-text search                                                                   | Not searched: a draft word finds nothing (except to staff previewing it)                                                                                                                                                                                                                                                                                                                                      |
| The names copied into a message that outlives its entity (a mail, the data export) | Not copied: a customer can never read a draft title back from a message                                                                                                                                                                                                                                                                                                                                       |
| A note's titles in its owner's data export                                         | Not in it: only the served languages are read, through the port, which filters again. Never who translated                                                                                                                                                                                                                                                                                                    |
| A row whose language no longer exists (a write racing a delete)                    | Served by nothing, for the same reason: the read is an allow-list of live languages                                                                                                                                                                                                                                                                                                                           |
| `translations` on `GET /notes/{id}`, for a holder of `read:Translation`            | Lists every row but the default's, drafts included                                                                                                                                                                                                                                                                                                                                                            |
| `GET /locales/{locale}/messages` and the dictionary                                | `404` to everyone but staff holding `readAll:Locale`                                                                                                                                                                                                                                                                                                                                                          |
| The manifest, `GET /locales`                                                       | Listed `active: false`, a language with a deployed file (`shared/locales/it.json`) included: the frontend bundles that file, and the flag is how it learns to stop offering it. A registered language is absent for a visitor. Staff holding `readAll:Locale` see every row                                                                                                                                   |
| The API itself: negotiation, the dictionary, mail, order snapshots                 | Never picks it. `Accept-Language` for it gets the default language, `GET /locales/{locale}/dictionary` answers `404`, mail to a buyer who saved it goes out in the default language, and a snapshot freezes the default language's text. The list the pick is made from is refreshed in the worker that took the write at once, and in the others within one refresh interval (except a staff preview, below) |
| Cached product responses                                                           | Cleared when the flag changes and when the language is deleted, since both change what is served and no entity was written                                                                                                                                                                                                                                                                                    |

Staff holding `readAll:Locale` see a draft whole: the manifest row and the dictionary (the
interface), and, by choosing it in the switcher, its translated text on the reads that translate
([below](#previewing-a-draft)). Entity text can be written into it from the editor's language
tabs. Going live is the one flag. Switching a language off keeps its
text; deleting it (allowed while it is on) removes its UI strings and its entity text.

The flag moves through two action endpoints, never through `PUT`/`PATCH`: `POST
/locales/{locale}/activate` and `/deactivate`, both on `update:Locale`. They refuse a move to the
state the language is already in (409 `LOCALE_LANGUAGE_ALREADY_ACTIVE` / `_INACTIVE`) and switching
the fallback language off (409 `LOCALE_LANGUAGE_IS_FALLBACK`); the cache clear, the overlay refresh
and the audit row (`admin.locale.activated` / `deactivated`) live there. A create body may still set
the initial value.

Every `Language` and every manifest row carries `actions` (`update`, `activate`, `deactivate`,
`delete`, and `deleteBlocked` when a caller allowed to delete could not yet), computed in
`services/actions.ts` so a client never restates the rules. The manifest is publicly cached, so
only a caller answered outside that cache (`readAll:Locale`) gets a flag set to `true`; a visitor's
answer carries them all `false`. A language that is only a deployed file has no row to switch, so
its flags are `false` for everyone.

### Previewing a draft

A caller holding `readAll:Locale` whose FIRST `Accept-Language` choice is a draft is answered in it
by the note reads. The
sign-in is the preview token: no new parameter, no new header.

|               |                                                                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Trigger       | The top-ranked range names a switched-off language (exact tag, case-insensitive) and `canPreviewDrafts(caller)` is true               |
| Permission    | The draft dictionary's own predicate, asked through the translation port: the kernel names no subject                                 |
| Answer        | Draft text field by field over the normal live chain. `Content-Language: <draft>`, `Cache-Control: private, no-store`                 |
| Cache         | The preview flag skips Redis in both directions and wins over `scopeKey` ([redis-cache](../understand/redis-cache.md#draft-previews)) |
| Everyone else | The live pick, `200`, never an error: a `404` would reveal that the draft exists                                                      |
| Never         | Mail, orders, snapshots, messages, exports, cart, wishlist, facets: they run outside the request's preview context                    |
| CDN           | In cookie-session mode a CDN must bypass on the session cookie; jwt mode varies on `Authorization`                                    |

The oracle: the preview equals what a visitor gets the moment the language is switched on.

```mermaid
flowchart TD
    R["request<br/><i>Accept-Language: de</i>"] --> AL["attachLocale<br/>negotiate among live languages"]
    AL --> GA["getAuth<br/><i>request.caller</i>"]
    GA --> PV{"first choice is a draft<br/>and the caller may read drafts?"}
    PV -->|no| SC["setCache<br/>shared entry, public headers"]
    PV -->|yes| RB["re-bind: locale = de, preview<br/>private, no-store"]
    RB --> SC2["setCache sees the flag<br/>no Redis read, no write"]
    SC --> C["service applyTranslations"]
    SC2 --> C
    C --> RP["port resolve / search<br/>allow-list = live plus the draft tag"]
```

| Product      | Draft language for staff                                                  |
| ------------ | ------------------------------------------------------------------------- |
| Shopify      | Unpublished languages hidden from customers; staff preview from the admin |
| WPML         | Hidden languages shown to users who opt in                                |
| Polylang Pro | Deactivated languages visible to logged-in editors                        |
| Contentful   | A separate Preview API, with the delivery fallback rules                  |

## Conditional writes

A language is addressed by its tag, so its `If-Match` is keyed by the tag (case-insensitive: `pt-br`
is `pt-BR`), while the counter lives on its row. Switching it on or off moves the edit counter and
`updatedAt`, so an open name form is refused after a toggle; writing a dictionary entry moves
neither.

A language's entries are fenced on a second counter of the same row, its `revision` (what clients
re-fetch on). One counter per language, not per app: both lists, the one app's and the all-apps one
the export reads, answer it as the version of their `ETag`, so the tag of the export is the tag of
the import. The cost is one retry: a write to app X refuses an open import into app Y once, and
that is safe, where a per-app counter could not describe the all-apps list at all.

The imports check the language's counter; the single-entry `PUT` checks the entry's own:

- **The imports take it.** `PUT` and `PATCH /locales/{locale}/apps/{app}/entries` send the tag of a
  list read as `If-Match`; a language whose `revision` moved since is a 412 and nothing is written.
  An import that would change nothing is checked too (RFC 9110 §13.1.1 evaluates the condition
  before the method). The `PATCH` answers the new tag.
- **The single-entry `PUT` takes the entry's.** Each entry answers its version as `etag` in its
  body (both lists, the create, the item read, the `PUT`'s answer). The item read and the create
  also send it as `ETag`, the create with `Content-Location`. A save whose `If-Match` names an
  older version is a 412 and writes nothing. The header is optional. A value equal to the stored one
  is answered 200 before the check (RFC 9110 §13.1.1), which is also what the retry of a save with
  a lost answer gets. The row, its counter and the language's `revision` move in one transaction,
  so an import cannot land between them and pass a fence that has not moved yet.
- **The tag is in the body** because a `PUT` answers no `ETag` (RFC 9110 §9.3.4) and a word is
  edited from a list.
- **An import moves the counter of each word it changes**, and of none it leaves as it was. It does
  so by hand, since `bulkWrite` runs no hook.
- **The single-entry `POST` and `DELETE` take no check.**
- **An import's check and its bump are inside its own transaction** too: the fence is a read of
  the language row, so a bump that lands afterwards conflicts with the import's own and re-runs
  the whole attempt against the new counter.
- **Using a page's tag on the import URL is a house convention** (`if-match-edit-version`): the
  tag came from a GET with a query, the import has none. The client strips the query when it files
  a tag, and sends the all-apps list's tag explicitly on an import.

## Where its rules live

A module's rules do not always split into pure helpers. `locales` is the example of the constraint worth knowing before a split like it: its rules
answer with a rejection, not a verdict, so they stay in `services/` and the pure ones have nowhere
below it to go. `keys.ts` is where they live instead — the internal file, in
`present.ts`'s role.

Deleting the fallback language is refused with `LOCALE_LANGUAGE_IS_FALLBACK`, a 409: the lifecycle rule behind a delete, see [Write methods](../understand/write-methods.md).

Inside `services/` the files are:

| File              | What is in it                                                         |
| ----------------- | --------------------------------------------------------------------- |
| `keys.ts`         | the rules a key must pass to be stored and rendered (internal)        |
| `capabilities.ts` | which languages the deployment offers, static tier and dynamic merged |
| `languages.ts`    | registering, editing and removing a language                          |
| `entries.ts`      | one language's rows: the editing page, the writes and the bulk import |
| `messages.ts`     | the two reads that hand out stored copy                               |

`PUT /locales/{locale}/apps/{app}/entries/{entryId}` has no `PATCH` twin: it writes one field, and a `PATCH` would say exactly what the `PUT` says. See [Write methods](../understand/write-methods.md).

## Why its rules stay in services

A module may also carry module-owned declarations, each named for what it is: `audit.ts` (the actions it emits), `metrics.ts` (its Prometheus counters), `events.ts` (its
domain events) and `locales/` (its copy, in every language it ships). None of these is enumerated
anywhere central — `audit.ts` and `metrics.ts` register or augment themselves, `events.ts` holds the names of its events (their payloads are `asyncapi.domain-events.yaml`), while
`locales` is declared in the manifest so the i18n boot can walk the registry without naming a
domain. A module's slice of the demo records lives in `scenarios/<name>.ts` instead, deliberately
outside this list — see [Data](../reference/data.md#the-demo-records).

## How its reads are cached

The active locale manifest answers the SAME thing to every caller with the same read scope, so it stays cached, keyed by that scope and never per caller. A custom role or an API key can hold `readAll:Locale` without another subject's staff key; such a caller reads the anonymous scope and so shares the visitors' entry, which is why `scopeKey` alone is not trusted for a draft preview. The route list is in [Redis cache keys](../understand/redis-cache-keys.md).

## What is cached, and what clears it

The five public reads are kept in Redis for an hour and are [language-neutral](../understand/redis-cache-keys.md#language-neutral-routes):
one entry for every visitor, no `Vary: Accept-Language`. Each is filed under a tag, and a write clears only what it changed.

| Read                                                | Tag                |
| --------------------------------------------------- | ------------------ |
| `GET /locales`, `GET /locales/apps`                 | `locales:manifest` |
| `GET /locales/{locale}`, `/messages`, `/dictionary` | `locale:<code>`    |

Every write on a language (create, edit, switch on or off, delete, and each entry write) clears
`locale:<code>` and `locales:manifest`: the manifest carries each language's `active` flag and entry
count. The code is canonical, so `PT-br` and `pt-BR` are one tag. `/messages` and `/dictionary` name
the language of the path in `Content-Language`.

## The pipeline

The two tiers, and the two sinks they never share. Follow `app` and the whole module falls out.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 28, 'rankSpacing': 60}}}%%
flowchart LR
    F["shared/locales/*.json<br/><i>+ every module's locales/ — the files decide what EXISTS</i>"] --> I["i18next at boot<br/><i>tier 1 · what t() resolves</i>"]
    AD["admin<br/><i>never opens a code editor</i>"] --> DB[("override rows<br/><i>tier 2 · one per locale·app·key</i>")]
    DB -->|"app: backend<br/><i>re-layered at boot · on a timer · after every write</i>"| I
    DB -->|"app: frontend"| HT["GET /locales/:locale/messages"]
    HT --> FE["the frontend<br/><i>merges over what it bundles</i>"]
    I --> RS["every response<br/><i>copy · Content-Language</i>"]

    classDef files fill:#ccfbf1,stroke:#0f766e,color:#111827;
    classDef rows fill:#ede9fe,stroke:#7c3aed,color:#111827;
    classDef sink fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef ui fill:#fce7f3,stroke:#db2777,color:#111827;
    class F,I files;
    class AD,DB rows;
    class HT,RS sink;
    class FE ui;
```

Nothing on that diagram is awaited on the request path. Mongo down and the overlay goes stale while
every response still resolves its copy from the files.

## The translations collection

A third axis, unrelated to the two tiers above: not the app's own UI copy, but content an editor
or anyone holding `update:Translation` writes — a product's `title`, its `description`. This
module owns that collection
too, though nothing about it is a tier — see
[Internationalisation](../understand/i18n.md#tier-3-user-authored-content) for how it composes with tier
1's fallback locale and tier 2's `locales` collection.

One row per `(entityType, entityId, locale)`, unique on that triple
(`translations_entity_locale` in `src/modules/locales/model.ts`). Rows exist for the OTHER
languages only: the default language (`NODE_FALLBACK_LOCALE`) is the entity's own text, as in
Shopify, Medusa, Saleor and Magento. A leftover row in the default language is ignored by every read
(the repository's lookups and search skip that locale), so it can never shadow the entity's text.

| field          | what it is                                                                                                                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `entityType`   | A `translatables` registry key — generic over whatever modules register.                                                                                                                                      |
| `entityId`     | The translated document's id.                                                                                                                                                                                 |
| `fields`       | `Record<string, string>` — `{ title, description }` for a product.                                                                                                                                            |
| `sourceDigest` | Hash of the entity's own text (the default language) at the moment THIS row was written, read from the record. The admin read compares it with the current text's digest and flags the row `outdated`.        |
| `origin`       | `machine` or `human` — what a reviewer would prioritise. No workflow gate behind either: a write is live immediately. Required on a PATCH entry; a PUT entry that leaves it out is stored `human`.            |
| `translatedBy` | Whoever last wrote the row, for the audit trail. Unset when that account is erased: the text stays on other people's records, the person goes. The erased person's own notes go with their translated titles. |

`src/modules/locales/services/translations.ts` owns the write path: `planTranslationWrites`
validates a whole PATCH-shaped batch — the locale exists (active or not: a draft language is where
content is written before it goes live), every field name is one the registry declares for that
`entityType` — before anything is written; `writePlannedTranslations`
applies it, stamping each row whose own text is new or changed with the digest of the entity's text
as the record holds it (a row re-sent unchanged keeps its stored digest), read
inside the same transaction after the owner wrote its own document (see
`products`).

The registry's `sourceOf` is how `locales` reads that text without importing the owning module's
model; `markEdited` moves the owner's version, and says whether the owner is there. Neither writes the entity's text.

### The generic translations door, and why it's not the only one

`GET`/`PUT`/`PATCH /locales/translations/{entityType}/{id}` is generic across whatever
`translatables` declares — words only, any registered entity, and it has no way to touch anything
else about that entity. PUT replaces the whole set (a stored locale the body doesn't name is
deleted; the default language is never one of them), PATCH merges — the same replace/merge split
`/locales/{locale}/apps/{app}/entries` already uses for its own bulk import (body
`{ entries: { <key>: text } }`; under PATCH a `null` deletes its key, and a `null` for a key that is not stored does
nothing; an empty PATCH map changes nothing and answers 200). A note's own write
surface, `POST /notes` / `PUT`/`PATCH /notes/{id}`, writes the default-language title only: the
other languages go through this door.

The read answers the entity's `source` (`{ fields, digest }`, the default-language text) beside
`translations`, and each row carries `outdated`: true when its `sourceDigest` differs from
`source.digest`. That is Shopify's `Translation.outdated`. The door holds no digest of its own to
check a write against: the entity's version (`ETag`) is the one fence, and a title edit therefore
refuses a stale translation save with a 412 (rare, and accepted: the tag is shared on purpose).
The generic door applies the entity's own `fieldRules` (its write contract's rules for one locale's
fields), and stores the parsed value, so it cannot land what the entity's own door would refuse.

Both doors stay, on purpose:

| door                                      | who                                                 | may change a price | generic across entities |
| ----------------------------------------- | --------------------------------------------------- | ------------------ | ----------------------- |
| `/products/{id}`                          | holds `update:Product` **and** `update:Translation` | **yes**            | no — products only      |
| `/locales/translations/{entityType}/{id}` | any holder of `update:Translation`                  | **no**             | yes                     |

Collapsing them would mean handing anyone who may write a word `update:Product` just so a form can
save a title alongside a price — the coupling `Translation` was carved out as its own CASL subject
specifically to avoid. The shipped `editor` role happens to hold both keys, so it reaches both
doors; that is a fact about that role, not about the doors, and a deployment that cuts a words-only
role gets the separation back untouched. The generic door also has to
outlive `product`: the next `translatables` entry — a category description, a CMS page, an email
template — gets no product-shaped write surface of its own.

::: warning A locale slot's three states, on either door
Absent leaves that language's row untouched; a `{ fields, … }` object upserts it; `null` deletes
it. An empty `fields` object is a 422, never treated as a delete. Any slot for the default
language, `null` included, is a 422 too: that language is the entity's own text, written through
the entity's own door.
:::

### What happens when the translated thing goes away

| event                                             | what happens to its translation rows                                                                                                                                                                                                               |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A product is **soft**-deleted                     | Rows survive — a restore must not come back with no name in any language.                                                                                                                                                                          |
| A product is **hard**-deleted                     | Rows are removed in the SAME transaction as the product row and its outbox event, through `@kernel/translation`'s port — never via the `product.deleted` event, which fires on both delete paths and carries `hardDelete`, not the rows to remove. |
| A note is deleted, or its owner erased            | The rows go in the SAME transaction as the note (or the erasure's cascade), through the same port: one `removeAll` for all of an erased person's notes. The cover image, a file, goes after the commit.                                            |
| The owner goes while a translation is being saved | The save finds no owner row (`markEdited` answers `false`): nothing is written, the answer is the same 404 as for an owner that was never there, or 412 when the save carried an `If-Match`; nothing is written either way.                        |
| A language is deleted                             | Its rows cascade with it, the way `localeEntrySchema` rows already do (`src/modules/locales/repository.ts`'s `deleteLocaleCascade`), reported back as a count.                                                                                     |
| A language is only deactivated                    | Nothing — deactivating hides a language, it doesn't retire it.                                                                                                                                                                                     |
| The FALLBACK locale itself                        | Cannot be deleted or deactivated (`src/modules/locales/services/languages.ts`'s `rejectFallbackLocale`) — every entity's own text is written in it.                                                                                                |

`translatedBy` (who typed a translation) is an attribution pointer: it is forgotten when the staff account it names is erased, so the processing register needs no row for it. A note owner's data export may carry a translated title as a courtesy, never that pointer; the rows stay and keep working.

## The seeded languages

`scenarios/locales.ts` seeds five languages, each chosen to demonstrate one state a language and
its entries can be in — not five demo rows so much as five points on a small grid:

| Role           | Tag                         | What it demonstrates                                                                                                          |
| -------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `source`       | (the deployment's fallback) | The default language, the entities' own text. It has no `translations` rows, but it is registered and active like the others. |
| `downloadable` | `es`                        | Exists only as rows, no deployed dictionary file — downloadable from the API at runtime.                                      |
| `answerable`   | `it`                        | Deployed as files AND registered here, so its shipped copy can be overridden per key.                                         |
| `draft`        | `fr`                        | Being translated, not yet published.                                                                                          |
| `empty`        | `ja`                        | Registered and not yet translated at all.                                                                                     |

`locales` finishes seeding before the rest of `moduleFixtures` runs concurrently, because a row that
writes `translations` needs every locale in that write to already exist as a registered row first.

## Removing it

Deleting this module does not break the app — it becomes monolingual. `@kernel/translation`
ships its own fallback: an empty `translations` batch plans nothing, and one naming any locale —
the default language included — is a 422. Admin overrides, other languages and `/locales*` are
simply absent. A product's own row still carries its `title`/`description`, since the read path
treats no provider as "nothing to overlay," not an error.

### Changing the default language

`NODE_FALLBACK_LOCALE` is the language of the entities' own text. Changing it relabels that text as
the new language, and the old rows in the new default language are ignored from then on (Shopify:
"Changing your default language deletes your existing translations for the language that you switch
to"). There is no swap script. The product's title sort and search use the default language only.

## Where it departs from the template

`onRegistered` is filled here, and the manifest carries `translatables`, the cross-module lookup other modules resolve through. Its presenters are `presenters.ts`, plural: a language AND its entries. See [The module template](../understand/modules-template.md).

## Its apps

The apps a deployment serves are enumerated in `src/modules/locales/apps.ts` and published at `GET /locales/apps`. See [Tenancy](../understand/tenancy.md).

## The manifest field it uses

Every field is read by something: each router in `mounts` is mounted at its `basePath`, `locales` is handed to
i18next, `subscribe` attaches the module's event handlers, `onRegistered` runs once every module is
known — installing a kernel port, or resolving a cross-module lookup like `locales`'
`translatables`. That is the bar for a field being here at all. The subdomain and the `dependsOn` graph live next to
the manifest, in the module's own `module.yaml` — one plain file, read by `.dependency-cruiser.cjs`
as the enforced allow-list behind `npm run check:architecture`, not by the app at runtime — see
[Strategic DDD](../understand/strategic-ddd.md) §2 and §4. Demo data is not on the manifest either:
`scenarios/<module>.ts` reads a module's repository and factories directly.

## Language-neutral reads

`attachLocale` runs before routing, so it cannot read a flag off the route that will match. Each module lists its own reads (`AppModule.languageNeutralReads`), `onRegistered` hands the merged list to `setLanguageNeutralReads` (`middlewares/locale.ts`) at boot, and each cached route also declares `languageNeutral: true` on its `setCache`, so a response that does not depend on `Accept-Language` is cached once instead of once per language. See [Redis cache keys](../understand/redis-cache-keys.md#language-neutral-routes).

## Database overrides and the collection behind them

The files are **defaults**: someone who never opens a code editor can override any key from the admin screens, and those edits are backend-tenant rows in this module's collection. They are separate from the frontend-tenant rows a frontend downloads for its own UI. Which languages exist and which are `active` is the same `locales` collection that tier 2's override rows key off, read through `localeRepository`: not a second list. The files still stand alone: nothing in the overlay is awaited on the request path, so with Mongo down or no provider registered `t()` resolves from the deployed files exactly as it did before overrides existed. That is the property the whole module was arranged around. See [i18n](../understand/i18n.md#database-overrides).

## Writes that are not factory-backed

Entity translations (`PUT`/`PATCH /locales/translations/{entityType}/{id}`) and the locale entries bulk import (`PUT`/`PATCH /locales/{locale}/apps/{app}/entries`) are hand-written. Their bodies differ by verb where it matters: a `PATCH` locale entry merges field by field (a `null` clears one), a `PUT` states each locale whole. `PUT /locales/{locale}/apps/{app}/entries/{entryId}` has no `PATCH`. See [PUT replaces, PATCH merges](../understand/request-flow-strategies.md#put-replaces-patch-merges).

## Its undeclared 409 on write

`PUT` and `PATCH /locales/{locale}` answered an undeclared 409 until the walk, which judges every response against the contract, caught it. The fuzz suite's nullable-`locale` fold also hit `PUT`/`PATCH` of `/account` and `/users/{id}` ([Fuzz testing](../build/fuzz-testing.md)).

## Its fast fields

`GET /locales/*` (the five public reads) have no fast fields. Cache: Redis 1 h, `public, no-cache`; FE staleTime the toolkit default (1 h). Known limit: after a language publish an FE list can show the fallback text for up to 5 min.

## Its kernel file in Modules and tiers

- `translation.ts` — the hook `modules/locales` answers, so a decorator can resolve content without importing `src/modules/*`. See [Modules and tiers](../understand/modules-tiers.md).

## Read next

- [Internationalisation](../understand/i18n.md) — the mechanism both tiers, and the translations collection, run on
- `products` — a translatable entity, and its own write surface
- [Modules overview](./start.md) — the whole context map
- [Request Input](../understand/request-input.md) — how a locale is negotiated
