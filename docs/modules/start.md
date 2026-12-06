---
type: concept
audience: [developer]
---

# Modules

One page per domain, top to bottom. This is the **vertical** cut through the codebase; the rest of
this site is the horizontal one.

::: tip Which section answers which question

| You want                                          | Read                               |
| ------------------------------------------------- | ---------------------------------- |
| What a module _is_, and the rules every one obeys | [Theory](../understand/start.md)   |
| What **this** domain does, end to end             | a page in this section             |
| How a mechanism works, in general                 | [Tools](../understand/tool-map.md) |
| The contract-first workflow                       | [API](../build/api-contracts.md)   |
| "I landed on a filename"                          | [Files](../reference/start.md)     |
| :::                                               |

The division is one rule: **a horizontal page owns a mechanism, a module page owns a decision.**
Audit logs explains what an audit action is; the
module's own page lists which of its writes are audited and links back. Neither says the other's half.

The test that keeps it honest is the one this architecture is already built on — delete
`src/modules/notes/` and exactly one page in this site dies with it. Every other page loses a link
and nothing else.

## The map

Every arrow is a real `import` across a module boundary, through the target's `index.ts`. Read it
top to bottom: the leaves at the bottom are depended on by everyone and depend on nobody, which is
what makes them safe to change last and dangerous to change carelessly.

::: tip Generated, not drawn
The diagram and table below are produced by `npm run regenerate`, which reads the graph
`dependency-cruiser` already builds for `npm run check` — so they cannot drift from the
imports they describe. `npm run check` fails `npm run complete` when they have. Everything
outside the markers, including the warning below, is written by hand.
:::

<!-- module-graph:start -->

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 26, 'rankSpacing': 52}}}%%
flowchart TD
    admin_key["admin-key"]
    notes


    classDef core fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef supporting fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef generic fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef isolated fill:#f4f4f5,stroke:#a1a1aa,color:#52525b,stroke-dasharray:4 3;
    class admin_key,notes isolated;
```

|             | Reaches | Reached by |
| ----------- | ------- | ---------- |
| `admin-key` | —       | —          |
| `notes`     | —       | —          |

<!-- module-graph:end -->

A module that nothing reaches and that reaches nothing is drawn detached, as the grey dashed nodes
are. Deleting one takes exactly one folder and one page with it.

Mutual awareness without a cycle is the shape worth noticing. A module that something else holds a
reference to cannot import it back, so that half travels as a **domain event** rather than as an
import. A user's hard delete travels the other
way, as a `personalData.erase` hook each module declares and `users` runs in one transaction. The arrows above stay
one-way because the return path is the event bus; see [Events & Logging](../understand/events-and-logging.md).

::: warning Not every coupling is an arrow
This graph is derived from `import` statements, so it shows only the coupling the compiler can see.
Three kinds in this repo are real and invisible here, and each is written down in the docblock at
the top of the relevant `module.ts` because nothing mechanical can find them:

- **A shared fact.** `account` and `users` share the actual User record between them — a genuine
  single document, not a mirrored pair.
- **A name, not a symbol.** `observability` reads every domain's counters by string off the shared
  metrics registry, deliberately, so it can report on domains it may not import. Rename a counter
  and this compiles, lints and passes — and the dashboard goes flat.
- **Schema in the database.** `audit-logs` enforces its retention window with a TTL index, not with
  code. Its window is an env var, so changing it is a `db:sync` away — never a restart.

This is the reason those couplings are recorded as **prose next to the imports** rather than as a
typed field. A manifest field reconciled against the import graph could not express any of the
three: an edge no import backed would be rejected as stale.
:::

## Every module

Grouped by tier (the `tier:` tag in each module's own `module.yaml`): the **core** every
deployment keeps, then the **demo shop**, which the core tiers do not carry. Which of the two a
module is, is an enforced fact rather than a label —
[Core and shop](../understand/strategic-ddd.md#4a-core-and-shop). The subdomain each one
belongs to (core, supporting, generic) is the colouring of the map above, and is defined in
[Strategic DDD](../understand/strategic-ddd.md).

::: tip Generated, not listed
The list below is produced by `npm run regenerate` from each module's `module.yaml`
(its tier tag, `summary`) and the pages beside this one, the same way the sidebar is. A new module
appears here by declaring them.
:::

<!-- module-list:start -->

### Empty

The skeleton: the kernel, one example domain and one shared admin key to sign in with. Nothing else ships here.

- [`admin-key`](./admin-key.md) — One shared admin key in the environment, accepted as a bearer token. The empty tier's only way to sign in; optional, and refused as soon as a second sign-in module is installed.

### Core

Ships with every deployment, whatever the project becomes.

- [`notes`](./notes.md) — The module to copy when starting a new domain, and the anchor of the core tests: a small note with a draft, published, archived life. It SHOULD stay standalone (no dependency either way) and SHOULD NOT change shape lightly.

<!-- module-list:end -->

Every route in the application, in one table, is [Endpoints](../reference/endpoints.md). What each file
inside a module folder is, is [Modules (files)](../reference/src-modules.md).

## The two repositories

Most domains exist on both sides under the same name. **A few do not**, and neither does the
frontend's one extra module — an asymmetry that is real architecture rather than drift. The table is kept by hand; no check holds it to the code.

| This repository | `boilerplate-vue-frontend` | Note                                                                                                                                                                                                                                           |
| --------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `audit-logs`    | `observability`            | This module owns the trail and its own `GET /audit`; `observability` mounts a second, platform-scoped read (`GET /observability/audit`) over the same collection, and the screen that renders either is the frontend's `observability` module. |
| `access`        | none                       | Routeless: tenants and memberships back every other module's auth resolution, and no screen renders them directly.                                                                                                                             |
| `antibot`       | none                       | No screen of its own — whichever form is guarded (signup, reset, contact) fetches the challenge inline.                                                                                                                                        |
| everything else | the same name              | —                                                                                                                                                                                                                                              |

## Read next

- [Modules](../understand/modules.md) — what a module is, and the rules every one obeys
- [Adding & removing a module](../build/module-lifecycle.md) — what to do when you start or end a domain
