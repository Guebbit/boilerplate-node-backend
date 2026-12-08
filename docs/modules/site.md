---
type: concept
audience: [developer]
---

# site

Who runs the site: the operator identity `GET /config` publishes once it is set, and other modules print.

::: tip At a glance
**Owns** — the operator's legal identity: the `NODE_LEGAL_*` variables, `operatorIdentity()` that
reads them, the `Operator` schema, and `operator` on `GET /config`. No routes and no collection.
**Depends on** — nothing. A module that sells reads `operatorIdentity()` from its barrel and requires the identity in its own config check (`requireOperator`); the frontend shows it in the footer and the legal pages.
**Breaks if you change** — the `Operator` wire shape, which the paired frontend prints in its footer,
Terms, Legal notice and Privacy page.
:::

## Its neighbourhood

<!-- module-graph:site:start -->

_Solid arrows are imports. Dotted arrows are domain events — the return path an import
graph cannot see._

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 60}}}%%
flowchart LR
    site["site<br/><i>this module</i>"]
    invoicing["invoicing"]
    orders["orders"]
    shop["shop"]

    invoicing --> site
    orders --> site
    shop --> site

    classDef core fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef supporting fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef generic fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef centre fill:#ede9fe,stroke:#7c3aed,stroke-width:2px,color:#111827;
    class orders core;
    class invoicing,shop supporting;
    class site centre;
```

<!-- module-graph:site:end -->

## Operator identity {#operator-identity}

Who runs the site: `NODE_LEGAL_NAME`, `_STREET`, `_CITY`, `_ZIP`, `_COUNTRY` (optional for the site; until the five are set,
`GET /config` has no `operator` and the frontend shows its missing-text box. The country is an ISO 3166-1
alpha-2 code in any case, upper-cased, refused unless two letters),
`_EMAIL` (default `NODE_SUPPORT_EMAIL`), `_PHONE`, `_VAT_NUMBER`, `_TRADE_REGISTER`,
`_REGISTRATION_NUMBER` (optional). `operatorIdentity()` reads them live and `GET /config` serves
them as `operator` once the five are set.

It is here, not in a feature module, because any online service owes its provider identity (e-Commerce
Directive Art. 5(1), GDPR Art. 13(1)(a)), so a project with no shop keeps its footer, Terms,
Legal notice and Privacy page. Any module that prints the seller reads the rest.

## Why it is a module of its own {#own-module}

Putting the identity inside a sign-in module would make every reader of the operator's name depend on
the credential machinery. It is a separate context: nothing about signing in changes it, and nothing
about it changes signing in. `site` depends on no module, and the page that shows the Terms version
is the sign-in module's, beside the consent record that stores it.

A build where the operator is not set has no `operator` on `GET /config`, no operator line in the
footer, and a Legal page that opens with the red missing-text box; the site still boots. A module
that sells to consumers refuses to boot without the five, so a shop never runs without them. A
build with no `site` module has no `NODE_LEGAL_*` variables to set and no operator line anywhere.
That is a skeleton, not a legal or working site.

## Read next

- [Modules overview](./start.md) — the whole context map
