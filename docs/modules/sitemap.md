---
type: concept
audience: [developer]
---

# sitemap

sitemap.xml for search engines: the home page, the static pages and the pages each module lists, once per language.

::: tip At a glance
**Owns** — `sitemap.xml`: the static pages, plus the pages each module registers as a source, once per language, built on request.
**Depends on** — nothing: a module that has public pages declares them (`sitemapSources`), so no module is imported here. The languages come from the API's own served list (`@infrastructure/i18n`), so it works with no `locales` module (the deployed dictionaries plus the fallback language).
**Ships with** — the shop tier only. `notes`' source and the kernel's `sitemapSources` point are on every tier, so copying this folder into a lower tier lists published notes at once.
**Breaks if you change** — the index address: the frontend's `VITE_SITEMAP_URL` points `robots.txt` at `/sitemap/index.xml`.
:::

## Its neighbourhood

<!-- module-graph:sitemap:start -->

_Nothing reaches `sitemap` and it reaches nothing — no imports either way, no events either way. Deleting it takes one folder and this page, and no other page changes._

<!-- module-graph:sitemap:end -->

## The story

A client-rendered shop is invisible to a crawler that does not run its scripts, and a crawler that
does still needs a list of what exists. The server that owns the catalogue is the one that knows
the list, so the sitemap is built here from the modules' own data, not shipped as a file by the frontend.

```mermaid
flowchart LR
    Bot[Search engine] -->|"1. GET /robots.txt"| FE[Frontend nginx]
    FE -->|"Sitemap: VITE_SITEMAP_URL"| Bot
    Bot -->|2. GET /sitemap/index.xml| BE[sitemap module]
    BE --> Pages["pages-N.xml<br/>static pages × languages"]
    BE --> Src["notes-N.xml, products-N.xml, …<br/>one source per module × languages"]
    Src --> DB[(the module's own data)]
    Bot -->|3. opens a page| SPA[Vue router]
    SPA -->|"meta.access set → robots noindex"| Bot
```

The API host serves the sitemap while the pages live on the frontend host. That is allowed: a
`Sitemap:` line in the site's own `robots.txt` may name another host (sitemaps.org, "cross
submits"). The line is written by the frontend only when indexing is switched on there and `VITE_SITEMAP_URL` is set (the shop's deployment sets it to this module's index).

## The files

| Address                   | Lists                                                                       | `lastmod`                        |
| ------------------------- | --------------------------------------------------------------------------- | -------------------------------- |
| `/sitemap/index.xml`      | one `<source>-N.xml` per run of each source that has pages, sources A to Z  | none                             |
| `/sitemap/pages-N.xml`    | the home page and the static pages (`staticPages` of `frontend-links.yaml`) | none: nothing dates a prose page |
| `/sitemap/notes-N.xml`    | the published notes (`notes`); a draft or an archived note has no page      | the note's `updatedAt`           |
| `/sitemap/products-N.xml` | public products: active and not deleted (`products`)                        | the product's `updatedAt`        |

- **Always an index.** The address `robots.txt` names never changes as the pages grow
  (Shopify and Yoast do the same).
- **A source is a module's declaration.** A module with public pages adds `sitemapSources: { <name>:
{ count, page } }` to its manifest (`AppModule.sitemapSources`, a name of lowercase letters).
  `count()` says how many pages it lists, `page(n, size)` returns one run as paths and an optional
  `lastmod`. Two modules declaring one name stop the boot. A build without the module has no such
  source, and no file for it.
- **A file the index does not list is a 404:** a source nothing registered, or an `N` that is not a
  positive whole number, is not a safe integer, or is past the last run.
- **One `<url>` per language,** each with `xhtml:link rel="alternate"` for every active language and
  an `x-default` pointing at the default language while it is served, otherwise at the first served
  one (a hreflang target must be a page the same sitemap lists). The list is the one language negotiation uses, in tag order: the deployed dictionaries and the registered languages that are switched on, never a switched-off one.
- **A file never passes 50,000 `<url>`** (the sitemaps.org limit). Each product counts once per
  language, so a run holds `⌊limit ÷ languages⌋` pages.
- **`lastmod` is `updatedAt`** because it is accurate: a translation edit writes the product with
  `touch`, and a sale writes the stock level in `inventory`, which does not touch the product.
  Google uses `lastmod` only when it is reliable, and ignores `priority` and `changefreq`, so those
  are not written.
- **Cached for an hour** (`Cache-Control: public, max-age=3600`). No job and no file on disk: the
  answer is always current, and one process is the supported shape.
- **No switch.** It holds only addresses a stranger can already open. Whether anyone is pointed at
  it is the frontend's `VITE_ROBOTS_INDEX` and `VITE_SITEMAP_URL`.
- A page is `NODE_FRONTEND_URL/<language>/<path>`, the same template pattern as the mail links: a
  product's path is `NODE_FRONTEND_LINK_PRODUCT`, a note's is the `notePublished` row of
  `frontend-links.yaml`. The static page list is the `staticPages` rows of the same file, each
  declared by the module that owns the page: a page exists with the frontend's router, not per
  deployment.

## Configuration

| Variable                 | Default | Meaning                                                       |
| ------------------------ | ------- | ------------------------------------------------------------- |
| `NODE_SITEMAP_URL_LIMIT` | `50000` | most `<url>` entries in one file; lowered only to see a split |

A product page's path is `products`' `NODE_FRONTEND_LINK_PRODUCT` (`productPagePath`).

## Libraries

- **[`sitemap`](https://github.com/ekalinin/sitemap.js)** (npm, `^10`) writes the XML: `SitemapStream`
  for a file, `SitemapIndexStream` for the index, `xhtml:link` alternates included. Chosen over a
  hand-rolled writer because escaping, namespaces and the schema's element order are what go wrong
  by hand. It streams, so a 50,000-entry file never sits in memory as one string. Maintained
  (released 2026, Node ≥ 20.19.5; the repo needs ≥ 24.15). Only this module imports it.

## What this module deliberately does not do

- No per-page meta or Open Graph tags: that needs server rendering or prerendering.
- No image or news sitemaps, and no ping endpoint (Google retired sitemap ping in 2023).
- No category pages: categories are tags on a product, not pages.

## Read next

- [`products`](./products.md) and [`notes`](./notes.md) — own the pages their sources list
- [`locales`](./locales.md) — switching a language on or off changes which languages are served
- [Adding & Removing a Module](../build/module-lifecycle.md) — the deletability procedure
