---
type: task
audience: [developer]
---

# Adding & removing a module

The procedure, in order, with the commands. [Modules](../understand/modules.md) is the reasoning behind the
shape; this page is what you actually type.

Both halves are the same claim read in two directions:

> A domain is one folder, plus at most one hand-kept list
> ([the central edits](module-scaffolder.md#the-central-edits)). `npm run regenerate` writes its registration
> (`src/modules.generated.ts`: the import, the `enabledModules` entry and the `ModuleName` member). Adding it costs a
> folder and those; removing it costs `rm -rf`. Anything else that breaks is **real coupling**, and seeing it is the
> point.

That claim is not aspirational — the cost of one real addition is recorded below, honestly,
including the parts beyond the registration.

## Before you start

- A clean tree and a green `npm run complete:light:fix` on the base.
- The shape of a module: [the module registry](./module-registry.md) and [the module template](../understand/modules.md#the-module-template).
- A name: lower-case letters and single hyphens.

## The registry

The one folder-driven registry, and everything that reads from it: [The module registry](./module-registry.md).

## Steps {#adding-a-module}

::: tip Steps 1 to 5 can be generated
`npm run scaffold:module -- <name>` writes the folder, the contract fragment, the permission rules and set,
the smoke tests and the docs page, then regenerates (which registers the module). It also makes the one
edit outside the folder that a keyed module still needs (the PUT/PATCH
parity canary); the grant to `admin` is the folder's own `authorization-roles.yaml`. [Module scaffolder](module-scaffolder.md) has the
flow; the steps below are what it automates, and what you do by hand for a module of another shape.
:::

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 40, 'rankSpacing': 45}}}%%
flowchart LR
    A["1 · mkdir src/modules/&lt;name&gt;/<br/>write module.ts"] --> B["2 · the registry<br/><i>generated, step 4</i>"]
    B --> C["3 · the contract fragments<br/><i>if it serves HTTP</i>"]
    C --> D["4 · npm run regenerate"]
    D --> E["5 · write<br/>docs/modules/&lt;name&gt;.md"]
    E --> F["6 · copy shared files<br/>to the frontend"]
    F --> G["7 · npm run complete"]
    classDef s fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef d fill:#ede9fe,stroke:#7c3aed,color:#111827;
    class A,B,C,D,F,G s;
    class E d;
```

### 1 · The folder

At minimum a `module.ts` and a `module.yaml`. Everything else is the domain's own business — add a
file when the domain needs it, not because the table has a row for it.

```
src/modules/<name>/
    module.ts                      the manifest — the only file the generated registry imports
    module.yaml                    always — the `tier:` tag, summary, subdomain, siblings it may reach; see strategic-ddd.md §2
    routes.ts                      if it serves HTTP
    controllers/*.ts               ditto
    service.ts                     if it has behaviour
    services/                      instead of service.ts, once one file stops being readable
    repository.ts · model.ts       if it owns a collection
    domain/                        if it has rules worth proving without a database
    providers/                     if it owns an outbound port — see account/oauth/
    index.ts                       always — the convenience barrel, see strategic-ddd.md §5
    locales/{en,it,es}.json        if it produces user-facing text
    audit.ts · metrics.ts          if it records actions or numbers
    events.ts · emails.ts          if it publishes events or sends mail
    openapi.yaml                   its standalone slice of the REST contract
    asyncapi.yaml                  the same, if it owns a channel
    probes.ts                      the requests a spec cannot describe
    analytics.ts                   the event names it emits
    factories.ts                   how its test/demo records are built
    tests/unit/ · tests/contract/  co-located, deleted with the module

scenarios/<name>.ts                its demo records — outside src/, see build/demo-profile.md
```

Everything at that root is a layer or a self-registering slot; everything that is a **subject**
is a folder named for it. That is the rule, and it is what decides where a new file goes when the
list above has no row for it. `openapi.yaml` and `probes.ts` are the contract slice this module
owns; [Contract Ownership & Fragmentation](contract-fragmentation.md) is what reads them.

::: tip The module to copy is `notes`
Start from `src/modules/notes` ([the module template](../understand/modules.md#the-module-template)), not from
a module with dependencies. It is `tier:core` (every tier carries it; delete it by hand once you have your own module), and it depends on no module and sends no mail. It is also the anchor of the core tests, so it SHOULD stay standalone and keep its shape. It carries a public route above a gate, guarded writes with an own-rows rule and a staff one, a
status lifecycle, a rate-limit budget, locales, a personal-data section with an
export and an erasure, an audit vocabulary and a contract slice, and it shows each optional
capability in its own files, and [its page](../modules/notes.md) says what it does. A copy of a module that depends on others starts life with dependencies the
core may not have.
:::

A new `package.json` dependency this module alone needs is this module's, the moment nothing else
imports it — no registry entry, just the vetting rules and a `## Libraries` section on the
module's page. See [Libraries a module owns](../understand/modules.md#libraries-a-module-owns).

**A config line outside the module is still the module's.** A compose service only it needs, an `.env-example` variable nothing else reads — none of
these can live under `src/modules/<name>/`, but deleting the module should still mean deleting
them. Wherever the file format allows a comment, that line carries:

```
# WARNING: owned by the <name> module — delete it when removing the module (docs/modules/<name>.md)
```

A module's scheduled jobs are the exception to the exception: they are declared on its manifest
(`jobs`), and `npm run regenerate` writes `docker/crontab`
from them, so there is no line to remember to delete. `tests/cross-cutting/scheduled-jobs.test.ts`
holds the declarations to their rules, and `npm run check` holds the generated files to them.
See `sweep:webhook-retries` (`src/modules/webhooks/jobs.ts`) for the pattern.

The manifest is the whole contract between the domain and the application:

```ts
// src/modules/notes/module.ts (abridged)
import path from 'node:path';
import type { AppModule } from '@kernel/registry';
import { router } from './routes';

/**
 * A small note with an owner and a draft, published, archived life. A leaf in both directions:
 * it depends on no module, and no module depends on it.
 */
export default {
    name: 'notes',
    mounts: [{ basePath: '/notes', routes: router }],
    // REQUIRED, not optional — a module cannot compile without answering this. 'none' is the
    // explicit, reviewed answer for a module with nothing personal to export.
    personalData: [{ section: 'notes', collect: collectPersonalData, erase: eraseForUser }],
    locales: path.join(__dirname, 'locales')
} satisfies AppModule;
```

Every field here is read by something at boot — that is the bar for adding one. What the module
reaches for is its `import` statements, and how it reaches is the docblock above the manifest, in
prose, where a reader meets both at once. Write that docblock while you still remember why you drew
the boundary: the question is easiest to answer now and hardest once the module is six months old.
See [Strategic DDD](../understand/strategic-ddd.md) for the four kinds of relationship worth naming in it.

::: tip A domain with no URL is a first-class module
Omit `mounts` entirely and you get a headless module — `access` is one.
`AppModule` is a plain interface, and `app/routes.ts` mounts only what a module lists in `mounts`, so a
module with none is skipped rather than reported.
:::

### 2 · The registration

Nothing to write. `npm run regenerate` (step 4) lists every folder that has a `module.ts` in
`src/modules.generated.ts`, which `src/modules.ts` re-exports:

```ts
// src/modules.generated.ts — generated, gitignored
import notes from './modules/notes/module';

export const enabledModules: AppModule[] = [access, account, auditLogs /* … */, notes];

export type ModuleName = 'access' | 'account' | 'audit-logs' /* … */ | 'notes';
```

A table keyed on `ModuleName` (`scenarios/module-fixtures.ts`) refuses a name no module carries. The list is alphabetical, and its order
decides route-mounting sequence: irrelevant for distinct base paths, but two modules mounting on one base path
(a literal path in one, a parameter in the other) must not rely on it, which their contract tests check.

**Stop here if the domain serves no HTTP.** It is mounted, seeded, translated, audited and measured
already — nothing below applies.

### 3 · The fragments

Write `openapi.yaml`; its paths and tags reach the root contract by themselves
(`scripts/contracts/root-assembly.ts`); a path another module or the root already owns fails the
build. A line in `MODULE_ORDER` is optional —
it only chooses where the paths sit; without one the module is appended alphabetically. The same
goes for `MODULE_ASYNC_ORDER` if you wrote a top-level `asyncapi.yaml` (not `asyncapi.internal.yaml`
— see below). An `analytics.ts` needs no entry anywhere — the name is swept off disk. A
`scenarios/<name>.ts`, if the domain has demo data, is found by `npm run regenerate`, which
writes `scenarios/module-fixtures.generated.ts` — the rows themselves are produced by seeding the
catalogue and driving the real endpoints at boot, not assembled from a committed list.

Whether the channels reach a browser is a naming choice, not a registry entry: `asyncapi.yaml` IS
the module's public event catalogue — an SSE stream, a websocket — and lands in `asyncapi.public.yaml`,
copied to the paired frontend. `asyncapi.internal.yaml` is a queue crossing a broker the frontend
cannot open, and never leaves this bundle. A domain can own either, both, or neither.

A module that fires a public webhook adds `asyncapi.webhooks.yaml` (a fragment of the `webhooks`
section, merged only while `webhooks` exists) and a `publicEvents` entry on its manifest; `notes`
is the one to copy.

A listed order entry with no fragment on disk is ignored, and a fragment on disk with no entry is
appended — neither fails the bundle, because membership is what is on disk. The same goes for a
`probes.ts`: the client collections find it by scanning the module folders.

### 4 · Bundle

```bash
npm run regenerate -- --no-sync   # bundles, generated client and schemas, every generated doc block
npm run lint:openapi              # spectral
```

`contracts:bundle` bundles the contract documents and stops there. The client collections are
generated and `.gitignore`d, so they are opt-in:

```bash
npm run contracts:bundle -- bruno
```

`contract.generated.bruno.yml` lands at the repo root, untracked, built from the committed
`openapi.yaml` and `scenarios/subjects.ts`'s example ids. They are generated and never hand-edited —
a request the contract cannot describe belongs in that module's `probes.ts`.

### 5 · The page

Write `docs/modules/<name>.md` by hand. Nothing generates it, and the shape every existing page
follows is three parts:

- the **At a glance** box — what it owns, what it depends on, what breaks if you change it
- **The story** — why the domain exists, the decisions that are not obvious from the code, the traps
- **Related pages** — the siblings and the horizontal pages a reader will want next

The code comes from `notes`. For the page, copy [`notes`'s](../modules/notes.md) and replace it. Do not
restate what the code already says — the routes are in `src/modules/<name>/routes.ts` and
`openapi.yaml`, the fields are in `model.ts`, and a page repeating either goes stale the first time
someone edits the source and not the prose. A module page owns the DECISION; the mechanism belongs
to a page under [Tools](../understand/tool-map.md) or [Theory](../understand/start.md).

Then fill in the descriptor the page is listed from — no other registration:

- `summary` and the `tier:` tag in `module.yaml` put the module in the index and the `/modules/` sidebar,
  under its tier

If the domain carries a file shape no other module has, give it a row in
[`docs/reference/src-modules.md`](../reference/src-modules.md) so the vocabulary stays written
down.

### 6 · The paired repo

`openapi.yaml` and the other shared bundles are byte-identical across the two repos. Copy them over
and run the identity gate on both sides:

```bash
npm run check
```

A red `spec-identity` after adding a domain is **correct** — it is the gate saying the frontend has
not received the regenerated files yet. See [the shared contract](./module-removal.md#the-shared-contract-in-both-directions).

### 7 · Check

```bash
npm run complete
```

### What it actually cost

A module, measured at its addition, with the section-order entries and docs registrations since
made optional or automatic:

|                                                  |                                                            |
| ------------------------------------------------ | ---------------------------------------------------------- |
| files added                                      | one folder                                                 |
| lines changed elsewhere                          | its section-order entries                                  |
| documentation written by hand                    | two sections of one page — the rest is generated           |
| existing files needing an edit to accommodate it | **0**                                                      |
| generated unasked                                | the bundles; the client collections when asked for by name |

---

## Removing a module

Moved to [Removing a module](./module-removal.md#removing-a-module).

## Re-running the deletability check {#re-running-the-deletability-check}

Moved to [Re-running the deletability check](./module-removal.md#re-running-the-deletability-check).

## Read next

- [The module registry](./module-registry.md)

- [Removing a module](./module-removal.md)

- [Modules](../understand/modules.md) — why the shape is what it is
- [Layers](../understand/layers.md) — the layer stack inside one module
- [Contract Ownership & Fragmentation](contract-fragmentation.md) — how fragments become bundles
- [Modules overview](../modules/start.md) — the module pages this procedure adds to and removes from
