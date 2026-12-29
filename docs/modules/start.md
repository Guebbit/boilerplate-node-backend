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

:::

The division is one rule: **a horizontal page owns a mechanism, a module page owns a decision.**
A horizontal page explains what an audit action is; the
module's own page lists which of its writes are audited and links back. Neither says the other's half.

The test that keeps it honest is the one this architecture is already built on — delete
`src/modules/notes/` and exactly one page in this site dies with it. Every other page loses a link
and nothing else.

## The map

Each module stands on a named floor and uses only its own floor and the ones below; a use that goes
up is shown in red. The number on a module is how many others use it: the higher, the more carefully
to change it. Every use is a real `import` across a module boundary, through the target's
`index.ts`. A module names its floor in its own `module.yaml` (`floor:`); the list of floors is
`FLOORS` in `scripts/docs/module-descriptor.ts`.

::: tip Generated, not drawn
The map and table below are produced by `npm run regenerate`, which reads the graph
`dependency-cruiser` already builds for `npm run check:architecture` — so they cannot drift from the
imports they describe. `npm run check:contracts` fails `npm run complete` when they have. Everything
outside the markers, including the warning below, is written by hand.
:::

<!-- module-graph:start -->

<ModuleMap>
<dl class="mm-floors">
<div class="mm-floor" style="--mm-level: 0">
<dt>People and access <small>who may do what</small></dt>
<dd>
<button type="button" disabled class="mm-chip" data-module="admin-key" data-uses="" data-used-by=""><i class="mm-dot mm-generic"></i>admin-key<span class="visually-hidden">, generic subdomain, used by 0</span></button>
</dd>
</div>
<div class="mm-floor" style="--mm-level: 1">
<dt>Platform <small>what any site needs</small></dt>
<dd>
<button type="button" disabled class="mm-chip" data-module="notes" data-uses="" data-used-by=""><i class="mm-dot mm-generic"></i>notes<span class="visually-hidden">, generic subdomain, used by 0</span></button>
<button type="button" disabled class="mm-chip" data-module="site" data-uses="" data-used-by=""><i class="mm-dot mm-generic"></i>site<span class="visually-hidden">, generic subdomain, used by 0</span></button>
</dd>
</div>
</dl>
<p class="mm-key">
<span><i class="mm-dot mm-generic"></i>generic subdomain</span>
<span>number: how many modules use it</span>
</p>
<p class="mm-note">No module uses a floor above its own.</p>
</ModuleMap>

|             | Reaches | Reached by |
| ----------- | ------- | ---------- |
| `admin-key` | —       | —          |
| `notes`     | —       | —          |
| `site`      | —       | —          |

<!-- module-graph:end -->

A module with no number, and with nothing in its row of the table, stands alone: nothing reaches it
and it reaches nothing. Deleting one takes exactly one folder and one page with it.

Mutual awareness without a cycle is the shape worth noticing. A module that something else holds a
reference to cannot import it back, so that half travels as a **domain event** rather than as an
import; see [Events & Logging](../understand/events-and-logging.md).

::: warning Not every coupling is on the map
This map is derived from `import` statements, so it shows only the coupling the compiler can see.
A shared record, a name read by string off a shared registry, or a rule held by the database (a TTL
index) are all real and invisible here; each is written down in the docblock at the top of the
relevant `module.ts`, because nothing mechanical can find it.
:::

## Every module

Grouped by tier (the `tier:` tag in each module's own `module.yaml`). The subdomain each one
belongs to (core, supporting, generic) is the dot on the map above, and is defined in
[Strategic DDD](../understand/strategic-ddd.md).

::: tip Generated, not listed
The list below is produced by `npm run regenerate` from each module's `module.yaml`
(its tier tag, `summary`) and the pages beside this one, the same way the sidebar is. A new module
appears here by declaring them.
:::

<!-- module-list:start -->

### Empty

Only on the empty tier: stand-ins a higher tier replaces.

- [`admin-key`](./admin-key.md) — One shared admin key in the environment, accepted as a bearer token. The empty tier's only way to sign in; optional, and refused as soon as a second sign-in module is installed.

### Core

Ships with every deployment, whatever the project becomes.

- [`notes`](./notes.md) — The module to copy when starting a new domain, and the anchor of the core tests: a small note with a draft, published, archived life. It SHOULD stay standalone (no dependency either way) and SHOULD NOT change shape lightly.
- [`site`](./site.md) — Who runs the site: the operator identity `GET /config` publishes once it is set, and other modules print.

<!-- module-list:end -->

Every route in the application, in one table, is [Endpoints](../reference/endpoints.md). What each file
inside a module folder is, is [Modules (files)](../reference/src-modules.md).

## The two repositories

Every module here has a frontend module of the same name in `boilerplate-vue-frontend`.

## Read next

- [Modules](../understand/modules.md) — what a module is, and the rules every one obeys
- [Adding & removing a module](../build/module-lifecycle.md) — what to do when you start or end a domain
