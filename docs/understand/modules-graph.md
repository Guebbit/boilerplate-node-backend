---
type: concept
audience: [developer, architect]
---

# Modules: the dependency graph and boot order

Who may import whom, and the order modules start in.

## The dependency graph

::: tip The graph itself lives on one page, generated
Every edge, and every node's `reaches`/`reached by` row, is generated from the manifests on
[the Modules overview](../modules/start.md#the-map) — that page is the census; a second, hand-drawn
one here would only go stale. What follows is the **rules** the generated graph obeys, read through
today's shape as an example.
:::

Every use on the map is an import across a module boundary, through the target's barrel; a module that needs another's data asks its barrel, never its files.

The reverse direction is domain events, and it is a **separate** graph on purpose — an event edge is
exactly the edge that would have made the import graph a cycle. Every module page's generated neighbourhood graph draws its own event edges as dotted arrows.

Every import is also one of four **kinds** — `conformist`, `customer-supplier`,
`published-language` or `shared-kernel` — though nothing on the map labels which; naming the kind
is what turns "who touches `notes`?" into "what does changing `notes` cost?" — see
[Strategic DDD](./strategic-ddd.md) for what each one means and how to tell them apart by hand.

That pairing is the answer to mutual need. When module A holds a reference to module B and B must tell A when a row goes, the two imports would be a cycle; as one import plus one
event it is a straight edge:

```mermaid
%%{init: {'sequence': {'mirrorActors': false}}}%%
sequenceDiagram
    participant P as B (owner)
    participant B as kernel/events
    participant C as A (dependant)
    Note over C,P: A → B is the only IMPORT
    Note over P: row deleted + outbox row, one transaction
    P->>B: the relay emits 'b.deleted'
    B->>C: handler (awaited)
    C-->>B: references cleaned
    B-->>P: all handlers settled
    Note over P: a handler that threw is retried by the relay
```

Handlers are **awaited in registration order** within one delivery. `b.deleted` rides the
[transactional outbox](outbox.md), so the event is written with the delete and the relay
delivers it right after the commit; a handler that throws leaves the row pending and the relay
redelivers, so every handler must be idempotent. On the plain bus a throwing handler is logged and
does not fail the emitter — a listener must not roll back an operation that was already authorised.

### The bus is not transactional, and must not be made so

That last sentence has a consequence worth stating outright, because it looks like a bug the first
time you meet it: if A's cleanup throws while a B row is being hard-deleted, **the row is
still deleted and the orphaned references stay**.

This is deliberate. The emitting module cannot reason about the failure modes of code it has never
heard of, and a subscriber must not be able to veto an operation it never authorised.

**The thing to not do:** if a future flow needs cross-module cleanup to be all-or-nothing, this is
the wrong primitive and must not be bent into one. Awaiting handlers inside the emitter's
transaction makes every subscriber a participant in a transaction it cannot see — which is how the
dependency arrow this bus exists to remove comes back, pointing the other way. Either that cleanup
belongs in the owning module, or the two modules were one module.

## Boot order

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 35, 'rankSpacing': 40}}}%%
flowchart TD
    E["validate env"] --> DB["connect database"]
    DB --> CQ["cache · queue · workers"]
    CQ --> L["registerLocaleDirectories&lpar;&rpar;<br/><i>from each manifest</i>"]
    L --> I["i18next.init&lpar;&rpar;<br/><i>reads the merged result</i>"]
    I --> S["listen"]
    RM["registerModules&lpar;&rpar;<br/><i>validate config · subscribe · onRegistered</i>"] --> MNT["mount routers by mounts"]
    MNT --> H404["404 catch-all"]

    classDef boot fill:#fef3c7,stroke:#d97706,color:#111827;
    class E,DB,CQ,L,I,S,RM,MNT,H404 boot;
```

Two orderings are load-bearing: locale directories must be registered **before** `i18next.init()`,
which reads the merged dictionaries; and `registerModules` must run **before** the first route
exists, so every subscription is attached before anything can emit.

## Read next

- [modules](./modules.md): the hub this page belongs to.
