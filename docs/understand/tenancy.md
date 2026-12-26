---
type: concept
audience: [developer, architect]
---

# Tenancy

The code underneath this page is **tenant-aware**: roles, memberships and a `tenants` collection
all exist, and the conformance suite proves the model works for more than one organisation. What
this deployment **ships** is one organisation per running stack, on purpose. This page is why, and
what that decision actually costs.

## 1 · What a "tenant" even is

Think of an apartment building. Every unit has its own lock, its own lease, its own mail slot — one
building, many households who never see each other's rooms. In software, a **tenant** is one
customer organisation of a system built to serve many: one site, one law firm, one non-profit.

The building analogy stops there, because software has a choice a real building doesn't: whether
those households share one structure at all, or each gets its own building. That choice is what the
rest of this page is about — drop the analogy and read on.

## 2 · The three models, drawn

```mermaid
flowchart TB
    subgraph SILO["SILO — what we chose"]
        direction TB
        A1["acme.org"] --> A2["app container"] --> A3[("acme database")]
        B1["brava.org"] --> B2["app container"] --> B3[("brava database")]
    end

    subgraph BRIDGE["BRIDGE — shared compute, siloed storage"]
        direction TB
        D1["acme.org"] --> D3["one app container"]
        D2["brava.org"] --> D3
        D3 --> D4[("acme database")]
        D3 --> D5[("brava database")]
    end

    subgraph POOLED["POOLED — what we declined"]
        direction TB
        C1["acme.app.com"] --> C3["one app container"]
        C2["brava.app.com"] --> C3
        C3 --> C4[("one database\nevery row tagged tenantId")]
    end
```

| Model      | What's shared | What optimises for                                             |
| ---------- | ------------- | -------------------------------------------------------------- |
| **Silo**   | Nothing       | Isolation and simplicity — the boundary is a machine, not code |
| **Bridge** | Compute       | Fewer processes to run, still one database per client          |
| **Pooled** | Everything    | Cost per client, self-service onboarding                       |

AWS's own SaaS guidance treats all three as legitimate — silo is not "the one you build before you
build multi-tenancy properly," it is the option with the strongest isolation of the three, because
nothing but a network boundary separates one client's data from another's.

## 3 · Our choice, and the trade

**Silo.** One compose stack, one database, per client organisation. We are trading **operational
repetition** — automatable, and visible the moment it breaks — for the **security risk** pooled
tenancy always carries: one forgotten `tenantId` filter away from showing a client someone else's
data, which is OWASP's own #1 API risk
([API1:2023, Broken Object Level Authorization](https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/)).

|                             | Silo (chosen)                                                                                                                                                    | Pooled (declined)                        |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Code to write               | **~0** — it already works this way                                                                                                                               | ~30–45 days, a third security-critical   |
| Cross-tenant leak           | **Structurally impossible**                                                                                                                                      | One forgotten filter away, always        |
| GDPR erasure for one client | **Drop a database**                                                                                                                                              | A careful cascade across ~24 collections |
| Data residency per client   | **Per-client, trivially**                                                                                                                                        | One region for everyone                  |
| Noisy neighbour             | **Impossible**                                                                                                                                                   | Needs per-tenant rate limits             |
| Cost per client             | One stack's RAM (~1–1.5 GB)                                                                                                                                      | Marginal                                 |
| Shipping a fix to everyone  | **N deployments**                                                                                                                                                | One deploy                               |
| Backups                     | **N backup containers, one second machine**: a `backup` service per stack, a repository and a password per client on the shared append-only server; **N drills** | One                                      |
| Onboarding a client         | Provision a stack                                                                                                                                                | An API call                              |

For non-profit clients holding EU personal data, trading operational repetition for security risk
is the right way round.

## 4 · What one client stack contains

```mermaid
flowchart TB
    Proxy(["TLS-terminating proxy\n(not shipped — put any in front)"]) --> App
    subgraph Stack["one client's compose.production.yaml"]
        Setup["setup\none-shot: db:sync, access:bootstrap, db:sync-media"] -.->|"must finish first"| App["app"]
        Setup -.-> Cron["cron"]
        Setup -.-> Workers["worker, worker-heavy"]
        App --> DB[("database\nreplica set rs0")]
        Cron --> DB
        Workers --> DB
        Workers --> Queue
        App --> Cache[("cache — Redis, optional")]
        App --> Limits[("limits — Redis, optional")]
        App --> Queue["queue — RabbitMQ, optional"]
        App --> Media[("media — Garage, the image bucket")]
    end

    classDef oneshot fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef app fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef data fill:#dcfce7,stroke:#16a34a,color:#111827;
    class Setup oneshot;
    class App,Cron,Workers app;
    class DB,Cache,Limits,Queue,Media data;
```

The app, `worker`, `worker-heavy`, a one-shot `setup` and a `cron` container, plus the stores behind the
`bundled` profile (database, cache, rate-limit Redis, queue, media) and the optional `monitoring`, `logs` and `faro`
profiles. Named volumes hold the stores and the uploads; two published ports (`app`, `media`; `faro` adds a third), all on
loopback.
`COMPOSE_PROJECT_NAME` is the only thing that changes between
clients: it namespaces every container, network and volume, and selects that client's `.env`.

## 5 · How a request finds its organisation

**Today's real path**, drawn from the merged code rather than a plan for it:

```mermaid
sequenceDiagram
    participant C as Caller
    participant R as the sign-in module's resolver
    participant P as kernel/permissions.ts callerInScope()

    C->>R: bearer token
    R-->>C: AuthContext { tenantId: DEPLOYMENT_TENANT_ID, roles: admin }, or a miss
    C->>P: callerInScope(context, 'tenant' | 'platform')
    P-->>C: Caller — tenantId proven `string` in tenant scope, `null` in platform scope
```

**There is no lookup.** `DEPLOYMENT_TENANT_ID` is a constant in `@kernel/access/tenant` — the Django
`SITE_ID` pattern: one organisation per database means its id can be fixed at build time instead of
resolved at boot. `AuthContext.tenantId` is a plain, non-nullable `string`; `Caller` is a
discriminated union on `scope`, so a tenant-scope caller's id is proven by the type, not asserted
with a runtime `!`. A stranger and the system actor both carry the same constant — everyone browses
the one site.

**What a pooled deployment would replace:** this one constant, with a per-request lookup (a
subdomain, a host header, a claim) — nothing downstream changes, because every rule already reads
the tenant from the resolved caller rather than from anything the request itself names.

## 6 · Why the code still has tenant columns

The platform/organisation split is real work, silo or not — an "operator" role administers the
**installation** (health, metrics, every tenant), while every other role acts inside **one**
organisation. That split earns its keep regardless of how many organisations exist.

Collections still carry an explicit column where a fork adds one, and each earns it:

| Collection                                  | Why it stays                                                                                                                                 |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `roles`, `memberships`                      | The platform-vs-organisation split — not tenancy scaffolding, the authorization model itself                                                 |
| `webhooksubscriptions`, `webhookdeliveries` | Silo doesn't remove the concept of "whose subscription this is," it just means there's one site's worth                                      |
| `apikeys`                                   | The key managers are found by the memberships stored under this id, and the key's rules are fixed at creation — load-bearing, not decoration |

None of them is on either public API contract — keeping the column costs nothing outside the backend,
and removing it would be a two-module refactor with no functional gain.

**One place it stays half-scoped, deliberately not fixed:** a fan-out
matches every enabled subscriber against an event
with no tenant filter at all. Correct here — there is only one site's subscribers to match. See
[§10](#_10-·-what-we-deliberately-did-not-build) for what pooled would have to fix about exactly this.

## 7 · The glossary of the two "tenants"

The word means two different things in this codebase, and confusing them costs a bad afternoon:

1. **`roles.tenantId` / `memberships.tenantId` and their like on a fork's own collections** — the
   organisation this whole page is about.
2. **The industry sense** — a customer of a SaaS product, the sense every section above uses.

The translation keyspace (`demo-be`, `demo-fe`, `mobile`) is not a tenant at all: it is an `app`,
enumerated by the locales module of a build that has one. Nothing to do
with an organisation.

## 8 · Hands-on: two clients on your laptop

The full walkthrough — bringing up two independent stacks, signing in to each, writing a real
note, and the two demonstrations that make silo a fact rather than a claim (a note in one stack
invisible to the other; deleting one stack leaving the other untouched) — lives on its own page:
**[Two Client Stacks](../operate/two-client-stacks.md)**. Everything there was run for real, not
sketched — including two rough edges an actual attempt surfaces that a diagram never would (a
podman-specific dependency-chain limit, and `mongodump --oplog`'s full-dump-only restriction).

## 9 · When to revisit this decision

Not a date — a trigger. Reopen the decision when **any** of these becomes true:

- More than ~15–20 client stacks, and updating them has become the thing you dread.
- A single client needs many isolated organisations **inside** their own instance.
- Self-service onboarding — a client onboards without anyone provisioning a stack for them.

Until then, the answer to "should this be pooled multi-tenant?" is **no, on purpose**.

## 10 · What we deliberately did not build

**Pooled multi-tenancy** — one process, one database, every row tagged `tenantId`, a CASL filter on
every read. It is real work: only a few modules compile a scoped read filter today
(`notes` and `locales` here) — every other one would need one added — and only
a few Mongoose models carry an organisation column.

**A concrete example of what "declined, not merely undone" means:** an event fan-out that matches
every enabled subscriber against an event, unconditionally. That is correct in silo — there is
only one site's worth of subscribers — and would be a real leak in pooled: one client's
events delivered to every other client's endpoint. Choosing silo didn't just skip writing a
filter here; it removed the need for one. Building pooled later means finding every place like this
one, not just the ones with an obvious column already sitting unused.

## Where to go next

| You want to                                   | Read                                                 |
| --------------------------------------------- | ---------------------------------------------------- |
| See the full authorization model this sits on | [Authorization](./authorization.md)                  |
| Run two stacks for real                       | [Two Client Stacks](../operate/two-client-stacks.md) |
| Back up what one stack holds                  | [Backups](../operate/backups.md)                     |
| Share one off-site machine between stacks     | [Backup server](../operate/backup-server.md)         |
| Pick a host that can run one stack            | [Hosting](../operate/hosting.md)                     |

## Read next

- [Authorization](./authorization.md)
- [Data Protection](./data-protection.md)
