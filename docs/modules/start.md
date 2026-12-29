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
[Audit logs](./audit-logs.md#audit-events) explains what an audit action is; the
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
<button type="button" disabled class="mm-chip" data-module="access" data-uses="" data-used-by="account api-keys users"><i class="mm-dot mm-generic"></i>access<span class="visually-hidden">, generic subdomain, used by 3</span><small aria-hidden="true">3</small></button>
<button type="button" disabled class="mm-chip" data-module="account" data-uses="access users" data-used-by="api-keys personal-tokens"><i class="mm-dot mm-generic"></i>account<span class="visually-hidden">, generic subdomain, used by 2</span><small aria-hidden="true">2</small></button>
<button type="button" disabled class="mm-chip" data-module="api-keys" data-uses="access account users" data-used-by=""><i class="mm-dot mm-generic"></i>api-keys<span class="visually-hidden">, generic subdomain, used by 0</span></button>
<button type="button" disabled class="mm-chip" data-module="personal-tokens" data-uses="account users" data-used-by=""><i class="mm-dot mm-generic"></i>personal-tokens<span class="visually-hidden">, generic subdomain, used by 0</span></button>
<button type="button" disabled class="mm-chip" data-module="users" data-uses="access" data-used-by="account api-keys personal-tokens"><i class="mm-dot mm-generic"></i>users<span class="visually-hidden">, generic subdomain, used by 3</span><small aria-hidden="true">3</small></button>
</dd>
</div>
<div class="mm-floor" style="--mm-level: 1">
<dt>Platform <small>what any site needs</small></dt>
<dd>
<button type="button" disabled class="mm-chip" data-module="antibot" data-uses="" data-used-by=""><i class="mm-dot mm-generic"></i>antibot<span class="visually-hidden">, generic subdomain, used by 0</span></button>
<button type="button" disabled class="mm-chip" data-module="audit-logs" data-uses="" data-used-by="observability"><i class="mm-dot mm-generic"></i>audit-logs<span class="visually-hidden">, generic subdomain, used by 1</span><small aria-hidden="true">1</small></button>
<button type="button" disabled class="mm-chip" data-module="locales" data-uses="" data-used-by=""><i class="mm-dot mm-generic"></i>locales<span class="visually-hidden">, generic subdomain, used by 0</span></button>
<button type="button" disabled class="mm-chip" data-module="notes" data-uses="" data-used-by=""><i class="mm-dot mm-generic"></i>notes<span class="visually-hidden">, generic subdomain, used by 0</span></button>
<button type="button" disabled class="mm-chip" data-module="observability" data-uses="audit-logs" data-used-by=""><i class="mm-dot mm-generic"></i>observability<span class="visually-hidden">, generic subdomain, used by 0</span></button>
<button type="button" disabled class="mm-chip" data-module="site" data-uses="" data-used-by=""><i class="mm-dot mm-generic"></i>site<span class="visually-hidden">, generic subdomain, used by 0</span></button>
<button type="button" disabled class="mm-chip" data-module="webhooks" data-uses="" data-used-by=""><i class="mm-dot mm-generic"></i>webhooks<span class="visually-hidden">, generic subdomain, used by 0</span></button>
</dd>
</div>
</dl>
<p class="mm-key">
<span><i class="mm-dot mm-generic"></i>generic subdomain</span>
<span>number: how many modules use it</span>
</p>
<p class="mm-note">No module uses a floor above its own.</p>
</ModuleMap>

|                   | Reaches                | Reached by                         |
| ----------------- | ---------------------- | ---------------------------------- |
| `account`         | access, users          | api-keys, personal-tokens          |
| `users`           | access                 | account, api-keys, personal-tokens |
| `access`          | —                      | account, api-keys, users           |
| `api-keys`        | access, account, users | —                                  |
| `personal-tokens` | account, users         | —                                  |
| `audit-logs`      | —                      | observability                      |
| `observability`   | audit-logs             | —                                  |
| `antibot`         | —                      | —                                  |
| `locales`         | —                      | —                                  |
| `notes`           | —                      | —                                  |
| `site`            | —                      | —                                  |
| `webhooks`        | —                      | —                                  |

<!-- module-graph:end -->

A module with no number, and with nothing in its row of the table, stands alone: nothing reaches it
and it reaches nothing. Deleting one takes exactly one folder and one page with it.

Mutual awareness without a cycle is the shape worth noticing. A module that something else holds a
reference to cannot import it back, so that half travels as a **domain event** rather than as an
import. A user's hard delete travels the other
way, as a `personalData.erase` hook each module declares and `users` runs in one transaction. The imports above stay
one-way because the return path is the event bus; see [Events & Logging](../understand/events-and-logging.md).

::: warning Not every coupling is on the map
This map is derived from `import` statements, so it shows only the coupling the compiler can see.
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
belongs to (core, supporting, generic) is the dot on the map above, and is defined in
[Strategic DDD](../understand/strategic-ddd.md).

::: tip Generated, not listed
The list below is produced by `npm run regenerate` from each module's `module.yaml`
(its tier tag, `summary`) and the pages beside this one, the same way the sidebar is. A new module
appears here by declaring them.
:::

<!-- module-list:start -->

### Core

Ships with every deployment, whatever the project becomes.

- [`access`](./access.md) — Headless. The tenant and membership model every role check reads, owned apart from account and users so neither has to.
- [`account`](./account.md) — Who is making this request: signup, login, sessions, two-factor, OAuth and the account lifecycle. Deeper: [OAuth](./account-oauth.md), [OAuth registration, outcomes and endpoints](./account-oauth-flow.md), [Proving an address, deletion and data export](./account-proof-and-export.md), [Sessions](./account-sessions.md), [Cookie mode and where sessions live](./account-sessions-cookie.md), [JWT mode: tokens, keys and claims](./account-sessions-jwt.md), [Freshness and step-up](./account-sessions-step-up.md), [Two-factor authentication](./account-two-factor.md).
- [`antibot`](./antibot.md) — The human-challenge port, and the endpoint that tells a frontend which provider is active.
- [`api-keys`](./api-keys.md) — Long-lived programmatic credentials, scoped to the same permission model a session uses.
- [`audit-logs`](./audit-logs.md) — Owns the audit trail; the read endpoint is its own, the platform operator's view lives in observability.
- [`locales`](./locales.md) — Language discovery and the API's own message dictionary.
- [`notes`](./notes.md) — The module to copy when starting a new domain, and the anchor of the core tests: a small note with a draft, published, archived life. It SHOULD stay standalone (no dependency either way) and SHOULD NOT change shape lightly.
- [`observability`](./observability.md) — Health, metrics, the platform operator's audit read and the SSE stream.
- [`personal-tokens`](./personal-tokens.md) — Personal access tokens: a person makes a `pat_…` token for their own script, which acts as them within the rules they gave it.
- [`site`](./site.md) — Who runs the site: the operator identity `GET /config` publishes once it is set, and other modules print.
- [`users`](./users.md) — Admin-side user management; the self-service half is account. Deeper: [Sibling doors and erasure](./users-siblings-and-erasure.md).
- [`webhooks`](./webhooks.md) — Outbound event delivery to a subscriber's own URL. Deeper: [Webhook delivery, switches and updates](./webhooks-delivery.md).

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

## What a module may declare and mount

A module does not have to serve HTTP. `mounts` is optional on the manifest and each entry
carries its `basePath` and router as a pair, so a domain that owns a collection and no URL is
a first-class entry rather than a special case. `access` is the example: it owns the tenant and
membership collections, but nothing in the boilerplate creates a tenant or grants a role over the
wire, so there is no URL of its own to mount — `account`, `api-keys` and `users` reach it only
through its barrel. `app/routes.ts` mounts a module only when it declares both, so a router without a mount point (or
the reverse) is skipped at runtime rather than rejected by the type.

`mounts` is optional, so a domain that owns data but no URL is an ordinary
entry rather than a special case — `access` declares none and `app/routes.ts` mounts only
what a module lists. A mount is a pair, `{ basePath, routes }`, and a module may list several:
`audit-logs` serves `/audit` and also `GET /account/consultations` at `/account`; `users` mounts two
routers at `/users`:

## Read next

- [Modules](../understand/modules.md) — what a module is, and the rules every one obeys
- [Adding & removing a module](../build/module-lifecycle.md) — what to do when you start or end a domain
