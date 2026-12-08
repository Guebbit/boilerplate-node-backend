---
type: concept
audience: [developer]
---

# observability

Health, metrics, the platform operator's audit read and the SSE stream.

::: tip At a glance
**Owns** — the operator-facing surface: health, the metrics overview, the live SSE stream, the scrape endpoint (also served by the worker process on its own port, `worker-routes.ts`), and the audit read.
**Depends on** — [`audit-logs`](./audit-logs.md), whose collection one of its routes reads.
**Breaks if you change** — the three authentication styles in `routes.ts`. They are not interchangeable.
:::

## Its neighbourhood

<!-- module-graph:observability:start -->

_Solid arrows are imports. Dotted arrows are domain events — the return path an import
graph cannot see._

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 60}}}%%
flowchart LR
    observability["observability<br/><i>this module</i>"]
    audit_logs["audit-logs"]

    observability --> audit_logs

    classDef core fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef supporting fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef generic fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef centre fill:#ede9fe,stroke:#7c3aed,stroke-width:2px,color:#111827;
    class audit_logs generic;
    class observability centre;
```

<!-- module-graph:observability:end -->

## Who can do what

Every rule this module declares and who holds it, role by role. The rule is what a route guard asks for; the set is what a role lists.

<!-- permissions:start -->

| Rule                         | Set                    | `guest` | `unverified` | `customer` | `manager` | `warehouse` | `support` | `editor` | `moderator` | `admin` | `operator` | Credential | What it lets them do                                     |
| ---------------------------- | ---------------------- | ------- | ------------ | ---------- | --------- | ----------- | --------- | -------- | ----------- | ------- | ---------- | ---------- | -------------------------------------------------------- |
| `read:ObservabilitySnapshot` | `ObservabilityDisplay` | —       | —            | —          | —         | —           | —         | —        | —           | —       | ✅         | —          | Read health, metrics overview and the operational audit. |

✅ held · `own` only the caller’s own rows · ⚡c / ⚡s needs a freshly proved session (critical / sensitive) ·
Credential: ✅ when an API key can be minted with the rule (a tier without an api-keys module mints none). Generated from the rules and sets in
`src/modules/*/authorization.yaml` and the roles in `shared/rules/authorization-roles.yaml`, asked of the
evaluator — [Authorization](../understand/authorization.md) explains the model.

<!-- permissions:end -->

## The story

This module owns **URLs, not data**. The readiness fold, job health, dead-letter depth, the process reader, the health payload, the SSE
hub and the scrape guard are its own files (`dependency-health.ts`, `job-health.ts`,
`parked-jobs.ts`, `process-snapshot.ts`, `health.ts`, `stream.ts`, `metrics-scraper.ts`) — only the shared Prometheus registry and
the HTTP request counters stay in `infrastructure/observability`, since every module registers its
own counters against that same registry (`metrics-registry.ts`, `metrics-http.ts`); this module's
own `http-readback.ts` turns those counters into the overview endpoint's and the SSE stream's
numbers — named apart from this module's own `metrics.ts` (a wiring file, never barrel-
published), which declares the one gauge it owns, `dependency_up`: each backing service's readiness,
read at scrape time from `dependency-health.ts`.
Beyond the audit read this module owns no collection at all, which is also why it has no `model.ts`
and no `repository.ts`. The totals other modules add to the overview are counted by those modules,
not here: see [What other modules add to the overview](#overview-figures).

::: tip The barrel has nothing worth promising
It carries the convenience barrel every module does, publishing this module's readiness/telemetry
services — but nothing reads it back: every route it serves is either an audit read through
`audit-logs` or a number read straight off `infrastructure/observability`, and no sibling module
has needed a service of its own yet.
:::

Every route here is authenticated, and the three styles are chosen per route rather than shared:
the SSE stream authenticates by cookie because an `EventSource` cannot send a header, and the
Prometheus scrape endpoint takes a static credential because a scraper has no session. `routes.ts`
documents each choice at the line that makes it.

The SSE stream counts against the same per-account cap as the notifications stream (a staff tab
holds two), and against the process ceiling: `NODE_SSE_MAX_STREAMS_PER_USER`,
`NODE_SSE_MAX_STREAMS`. See [denial of service](../understand/defences/denial-of-service.md).

Deleting this module removes the dashboard, not the measurements. The metrics keep being collected;
nothing serves them.

Its two frontend counterparts are the clearest asymmetry between the two repositories: `admin` renders the
health and metrics reads, `realtime` consumes the stream. One backend module, two frontend ones.

## The pipeline

Five routes, three authentication styles, two frontend consumers — and two routes that read a
collection: `/audit` reads the audit log, and `/health` reads the job leases and counts the outbox. The overview asks the
modules that add a total ([below](#overview-figures)), and those read their own collections.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 28, 'rankSpacing': 60}}}%%
flowchart LR
    H["/health<br/><i>normal guard</i>"] --> K["this module's own files<br/><i>readiness, job health, process reader, the scrape guard</i>"]
    MO["/metrics overview<br/><i>normal guard</i>"] --> K
    MO --> FG["modules' figures<br/><i>each module's own total, handed over at boot</i>"]
    SC["/metrics scrape<br/><i>static credential — a scraper has no session</i>"] --> K
    EV["/events · SSE<br/><i>cookie — EventSource cannot send a header</i>"] --> K
    K --> R["infrastructure/observability<br/><i>the shared Prometheus registry and HTTP counters</i>"]
    AU["/audit<br/><i>normal guard, incidents only</i>"] --> AL["audit-logs<br/><i>the audit log behind /audit</i>"]
    H --> LE["leases<br/><i>the job half of /health reads each job's last outcome</i>"]
    H --> OB["outbox<br/><i>the outbox half of /health counts the waiting and the parked rows</i>"]
    K --> AD["frontend admin"]
    AU --> AD
    EV --> RT["frontend realtime"]

    classDef route fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef own fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef infra fill:#ede9fe,stroke:#7c3aed,color:#111827;
    classDef peer fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef ui fill:#fce7f3,stroke:#db2777,color:#111827;
    class H,MO,SC,EV,AU route;
    class K own;
    class R infra;
    class AL,LE,OB,FG peer;
    class AD,RT ui;
```

## What other modules add to the overview {#overview-figures}

The overview's counters are read by name off the shared registry. Its totals (accounts, products
low on stock) are not counters: a module that has one declares it in its manifest, `AppModule.figures`,
and this module's `onRegistered` collects them once every module is known. It imports none of them.

| Rule            | What it means                                                                                                                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The key         | The module declares a short name; the answer shows `<module>.<name>` (`users.total`). Two modules may use one short name; two manifests of one module name may not, and the app refuses to boot. |
| The value       | A whole number read from the database on every call. Totals only: a figure that could single out a person does not belong here.                                                                  |
| A failure       | One figure that cannot be read costs only itself. It is logged, and the answer carries `{ key }` without a `value`. Absent is not zero.                                                          |
| Nobody plugs in | `figures` is left out of the answer, never `[]`, and the page draws no card.                                                                                                                     |
| Permission      | The route's own, `read:ObservabilitySnapshot`. A total names no row, id or person, so it needs nothing more.                                                                                     |

The figures a build has today: `users.total` (accounts not soft-deleted), and, where `inventory` is
deployed, `inventory.lowStock` and `inventory.unitsReserved`. Each is counted by its own module, so
the page names none of them: the frontend labels a key through `figure.<key>` in the owning
module's locale, and shows an unlabelled key as it is.

The contract is `ObservabilityFigure` in this module's `openapi.yaml`; the registry side is
`resolveFigures` in `kernel/registry.ts`; the read is `services/figures.ts`.

## Read next

- [`audit-logs`](./audit-logs.md) — the collection behind the audit route
- [The Observability Layer](../understand/observability-layer.md) — what is measured and where
- [Observability Reference](../operate/observability-reference.md) — every metric and its meaning
- [Observability Endpoints](../reference/observability.md) — the contract for these routes
- [AsyncAPI Workflow](../build/asyncapi-workflow.md) — the SSE stream's contract
