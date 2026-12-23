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

| Rule                         | Set                    | `guest` | `unverified` | `customer` | `manager` | `support` | `editor` | `moderator` | `admin` | `operator` | Credential | What it lets them do                                     |
| ---------------------------- | ---------------------- | ------- | ------------ | ---------- | --------- | --------- | -------- | ----------- | ------- | ---------- | ---------- | -------------------------------------------------------- |
| `read:ObservabilitySnapshot` | `ObservabilityDisplay` | —       | —            | —          | —         | —         | —        | —           | —       | ✅         | —          | Read health, metrics overview and the operational audit. |

✅ held · `own` only the caller’s own rows · ⚡c / ⚡s needs a freshly proved session (critical / sensitive) ·
Credential: ✅ when an API key or a personal token can hold the rule, ✅ not `kind` when that kind cannot, — when none can (a tier without a credential module makes none). Generated from the rules and sets in
`src/modules/*/authorization.yaml` and the roles in `shared/rules/authorization-roles.generated.yaml`, asked of the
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

The overview's counters are read by name off the shared registry. Its totals (accounts, say) are not counters: a module that has one declares it in its manifest, `AppModule.figures`,
and this module's `onRegistered` collects them once every module is known. It imports none of them.

| Rule            | What it means                                                                                                                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The key         | The module declares a short name; the answer shows `<module>.<name>` (`users.total`). Two modules may use one short name; two manifests of one module name may not, and the app refuses to boot. |
| The value       | A whole number read from the database on every call. Totals only: a figure that could single out a person does not belong here.                                                                  |
| A failure       | One figure that cannot be read costs only itself. It is logged, and the answer carries `{ key }` without a `value`. Absent is not zero.                                                          |
| Nobody plugs in | `figures` is left out of the answer, never `[]`, and the page draws no card.                                                                                                                     |
| Permission      | The route's own, `read:ObservabilitySnapshot`. A total names no row, id or person, so it needs nothing more.                                                                                     |

The figures a build has today: `users.total` (accounts not soft-deleted). Each is counted by its own module, so
the page names none of them: the frontend labels a key through `figure.<key>` in the owning
module's locale, and shows an unlabelled key as it is.

The contract is `ObservabilityFigure` in this module's `openapi.yaml`; the registry side is
`resolveFigures` in `kernel/registry.ts`; the read is `services/figures.ts`.

## What `/observability/metrics` exposes

| Metric                                                    | Why it is here                                                                                                         |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `http_requests_total`                                     | request rate, split by method/route/status                                                                             |
| `http_request_duration_seconds`                           | latency histogram for p50/p95/p99                                                                                      |
| `http_request_errors_total`                               | 4xx/5xx counts                                                                                                         |
| `http_requests_in_flight`                                 | concurrency at a glance                                                                                                |
| `dependency_up`                                           | each backing service serving (1) or not (0); unconfigured ones are not reported                                        |
| `cache_invalidation_failures_total`                       | writes whose stale cached response survived                                                                            |
| `cache_requests_total`                                    | `setCache` lookups by outcome — hit/miss/stale/refresh                                                                 |
| `query_timeouts_total`                                    | database queries killed at the time limit (answered 503 `QUERY_TIMEOUT`)                                               |
| `rate_limit_store_fallback_total`                         | limiter operations served without the `limits` Redis                                                                   |
| `rate_limit_refusals_total`                               | requests refused with 429, by budget                                                                                   |
| `process_unhandled_rejections_total`                      | promise rejections nobody handled (the process keeps running)                                                          |
| `queue_jobs_dead_lettered_total`                          | jobs parked in a `<queue>.dead`, or as `dead` in the fallback queue, by queue name                                     |
| `queue_held_jobs`, `queue_held_jobs_oldest_age_seconds`   | jobs held in the database while the broker was down, by channel: how many, and the oldest's age                        |
| `webhook_delivery_attempts_total`                         | outbound webhook delivery attempts, by outcome                                                                         |
| `webhook_subscriptions_auto_disabled_total`               | subscriptions auto-disabled for sustained failure                                                                      |
| `webhook_deliveries_overdue`                              | pending deliveries more than 10 min past due                                                                           |
| `security_events_total`                                   | forged or guessed credentials, by `security.*` action                                                                  |
| `auth_stale_credentials_total`                            | expired, revoked, idle or suspended credentials presented, by kind (`session`, `api_key`, `personal_token`) and reason |
| `auth_one_time_token_rejected_total`                      | refused reset/verify/email-change/restore links, by flow                                                               |
| `auth_refresh_token_reuse_detected_total`                 | refresh tokens replayed after rotation                                                                                 |
| `audit_sink_failures_total`                               | audit entries that could not be persisted                                                                              |
| `account_export_failed_total`                             | data exports whose build failed                                                                                        |
| `outbox_events_published_total` (+ `_retried_`, `_dead_`) | [outbox](../understand/outbox.md) delivery outcomes                                                                    |
| `db_client_operation_duration_seconds`                    | histogram of every database command, by collection, operation, outcome                                                 |
| `auth_login_total`, `account_export_failed_total`, …      | business counters                                                                                                      |
| `process_*` and `nodejs_*`                                | default `prom-client` runtime metrics                                                                                  |

The `route` label is the template Express matched — `/notes/:id` — read on `finish`, or
`unmatched` for a request that reached no handler. Never a requested path: prom-client evicts
nothing, and a public deployment is scanned against a near-infinite path dictionary, so a label
derived from the URL grows the registry for the life of the process.

## Alert rules {#alert-rules}

The app's rules are `docker/observability/prometheus.alert-rules.yaml`, a generated file: `npm run regenerate` joins `prometheus.alert-rules.root.yaml` (the rules that belong to no module) with each module's own `alerts.yaml`, so a removed module takes its alerts with it. Its `promtool` cases (`prometheus.alert-rules.test.yaml`) are joined the same way from `prometheus.alert-rules.test.root.yaml` and each module's `alerts.test.yaml`. Edit a root or a module file, never the output. The `security.rules` group that stays in the root (401/403, rate-limit, unhandled-rejection and forged-bearer signals) is sized for a quiet shop, and the rules each module owns follow it: every threshold carries a "tune to your traffic" comment, and none should be trusted before it has seen yours. <!-- doc-paths:ignore -->

The rules of the host (`Watchdog`, `AlertmanagerNotificationsFailing`, `PrometheusRuleEvaluationFailures`, `DiskAlmostFull`) are on [Prometheus](../operate/prometheus.md#alert-rules). The rules on a module's own metrics are on that module's page: [`account`](./account.md#alert-rules), [`webhooks`](./webhooks.md#alert-rules), [`audit-logs`](./audit-logs.md#alert-rules), [`api-keys`](./api-keys.md#alert-rules) and [`users`](./users.md#a-phone-that-cannot-be-read). This module owns the metrics route's own alert and the app-wide ones:

| Alert                        | What it means                                                                                                                                                                                                                                |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ApiDown`                    | scrape target unreachable > 1 min                                                                                                                                                                                                            |
| `WorkerDown`                 | the queue worker's scrape target unreachable > 1 min: queued jobs (mail, image digests, webhooks) are not being taken                                                                                                                        |
| `HeldJobsStuck`              | the oldest job held in the database fallback queue for a channel has waited > 15 min (`queue_held_jobs_oldest_age_seconds`): no worker of the role that takes it is draining. Held jobs have no TTL                                          |
| `DependencyUnavailable`      | the app reports Mongo (critical, 1 min), Redis or RabbitMQ (warning, 5 min) as not serving (`dependency_up`)                                                                                                                                 |
| `ApiRestarting`              | more than 2 process starts in 15 min: a crash loop (scrape every copy as its own target; `ApiDown` mutes it)                                                                                                                                 |
| `HighErrorRate`              | 5xx rate > 5 % of requests over 5 min (4xx are the client's, and have their own rules)                                                                                                                                                       |
| `HighP95Latency`             | p95 latency > 2 s over 5 min                                                                                                                                                                                                                 |
| `HighInFlightRequests`       | > 100 concurrent requests for 2 min                                                                                                                                                                                                          |
| `HighHeapUsage`              | heap > 90 % for 5 min                                                                                                                                                                                                                        |
| `QueueJobsParked`            | any job parked in `<queue>.dead` in the last 15 min                                                                                                                                                                                          |
| `OutboxEventsDead`           | any outbox event given up on in the last 15 min                                                                                                                                                                                              |
| `ScheduledJobStale`          | a job that may go a day or more between successes (the nightly ones, the weekly one) has not recorded one within its own `staleAfter`, 48 h unless it declares another; keeps firing until the job runs again or its `leases` row is deleted |
| `FrequentSweepStale`         | a job whose `staleAfter` is under a day (the every-minute and every-5-minute sweeps) has not recorded a success within it, 30 or 60 minutes today                                                                                            |
| `ScheduledJobNeverSucceeded` | a job has been recorded as run for over an hour and has never recorded a success                                                                                                                                                             |
| `UnauthorizedForbiddenRate`  | 401 and 403 answers above 2 per second for 10 min                                                                                                                                                                                            |
| `RateLimitStoreFallback`     | any limiter operation served without the `limits` Redis in 5 min                                                                                                                                                                             |
| `RateLimitRefusals`          | one budget refusing over 1 request per second for 10 min                                                                                                                                                                                     |
| `UnhandledRejections`        | any unhandled promise rejection in 15 min                                                                                                                                                                                                    |
| `ForgedBearerTokens`         | more than 10 bad-signature or malformed bearer tokens in 15 min                                                                                                                                                                              |
| `MetricsTokenGuessed`        | a wrong bearer token on `/observability/metrics`                                                                                                                                                                                             |

The expression, the `for` and the severity of each are in the rules file; the conditions above are the meaning, not a copy of the thresholds.

## Observability endpoints

See [Observability Endpoints](../reference/observability.md) for the full list. Key routes:

| Route                                 | Auth                                  | Returns                                                                                                         |
| ------------------------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `GET /observability/metrics`          | scraper bearer (`NODE_METRICS_TOKEN`) | Raw Prometheus exposition (text/plain) — scrape target                                                          |
| `GET /observability/health`           | `read:ObservabilitySnapshot`          | Full health snapshot: DB status, memory, CPU, integration flags, uptime                                         |
| `GET /observability/metrics/overview` | `read:ObservabilitySnapshot`          | KPI summary: HTTP totals, error rate, in-flight count, p50/p95 latency, auth counters, totals other modules add |
| `GET /observability/audit`            | `read:ObservabilitySnapshot`          | Recent incidents from the persisted audit trail, newest first                                                   |

These endpoints return **curated, domain-shaped summaries** — they are the data layer for a custom frontend, not raw Prometheus query results.

## SSE metrics stream

- `GET /observability/events` (`text/event-stream`, authenticated by refresh cookie, needs `read:ObservabilitySnapshot`)

Emits `metrics.snapshot` immediately on connect, then `metrics.updated` every 5 s and a `heartbeat` every 15 s.

Use this for live widgets in a custom UI. For historical charts, query your backend (which can read Prometheus), not process-local memory.

## Where it departs from the template

`workerMounts` is the same pair as `mounts`, for the worker process (`src/worker.ts`) on its own port: only this module fills it, with the Prometheus scrape, because two alert counters move only in the worker. See [The module template](../understand/modules-template.md).

## The analytics provider in the health answer

`GET /observability/health` reports the active provider as `telemetry.analytics`, `{ provider, configured }`, so a provider selected without its credentials is visible rather than indistinguishable from a working one. See [Analytics](../understand/analytics.md).

## Two routes that are not contract-tested from the request side

Both for transport reasons rather than contract ones:

- `GET /observability/events` — SSE never completes, so supertest hangs on it. Its payload is
  `asyncapi.yaml`'s to pin anyway.
- `GET /observability/metrics` — the 200 needs `NODE_METRICS_TOKEN` in the process environment.
  `src/modules/observability/tests/unit/metrics-scraper.test.ts` covers it there instead, including
  the deny-by-default 503 that fires when the token is unset.

## Why the dashboard reads counters by name

`get-observability-metrics-overview.ts` calls `metricsRegistry.getSingleMetric('auth_login_total')` and reports zero when the metric is absent. That is the single most important line in the module: it is why the one component whose job is to report on every domain imports none of them. The totals that are not counters reach it the other way round: each module declares its own (`AppModule.figures`) and the overview collects them at boot, so neither direction imports a domain. See [What other modules add to the overview](#overview-figures). The health side has three endpoints on purpose: `GET /livez` (alive), `GET /readyz` (should this instance receive traffic right now) and `GET /observability/health` (what specifically is missing, one `leases` query plus a read per adapter). A load balancer polls `/readyz`, never the detailed snapshot.

## Its AsyncAPI contract

The module declares its live feed as an SSE contract of its own (`asyncapi.yaml`, a public document that travels with the shared half): the channels `observability.metrics.snapshot`, `observability.metrics.updated` and `observability.heartbeat`. All three carry `ObservabilityMetricsPayload`, so all three get their own message alias, and the generated `OBSERVABILITY_CHANNELS` constant holds the frame names the stream code in `services/stream.ts` uses. The `sseLocal` server is declared here, because the server travels with the section whose channels bind to it. See [AsyncAPI workflow](../build/asyncapi-workflow.md).

## Why the metrics endpoint has its own credential

`/observability/metrics` cannot use the bearer token the other observability routes check
`read:ObservabilitySnapshot` on: it is scraped by Prometheus, which has no way to log in, refresh
a token or hold a session. What Prometheus does
support is a static bearer credential in its `scrape_configs`, so that is the credential here.

Left open, the endpoint is free reconnaissance: request volumes, error rates, latency percentiles,
in-flight counts, login success/failure counters, process uptime and heap. None of it is user data;
all of it is a map of how the service behaves and when it is weakest.

::: warning Deny by default
An unauthenticated metrics endpoint is not a state to arrive at by forgetting a variable, so an
unset `NODE_METRICS_TOKEN` denies rather than opens. The shipped `.env-example` and compose config
both set it, so the stack works out of the box — change it, like any other secret, before it faces
anything.
:::

The comparison is `timingSafeEqual`, not `===`: a byte-by-byte comparison that returns early leaks
the token's prefix to anyone willing to measure, and the whole token to anyone patient.

## Reaching its dashboards from a phone

With `NODE_HOST=0.0.0.0` in `.env` the API and the Faro telemetry receiver (which a phone's frontend posts to) publish to every interface. Every dashboard (Grafana, Prometheus, Umami, the Alloy UI, the docs) still binds `127.0.0.1` in `compose.override.yaml`, hard-coded, because several have no login at all and Grafana is an anonymous Admin.

See [Pairing and ports](../build/pairing-and-ports.md).

## How its scrape route is declared {#scrape-security}

`GET /observability/metrics` declares `[{metricsBearer: []}]`: the static scrape credential, not a session. See [OpenAPI Workflow](../build/openapi-workflow.md).

## Its barrel

This module owns no collection and no data a sibling could want, so its barrel is the narrowest surface in the repo: it publishes services nothing has needed to import yet. See [the barrel](../understand/strategic-ddd-barrel.md).

## Server-Sent Events

**In this repo.** `GET /observability/events` streams live process metrics — an initial snapshot, then updates every 5 s and a heartbeat every 15 s. It is an ordinary Express route (`src/modules/observability/services/stream.ts`), so all the usual middleware applies. Event names and payload shapes come from `asyncapi.yaml`.

## Its stream under the Kubernetes drill {#its-stream-under-the-kubernetes-drill}

The rig's drill (`k8s/drill.ts`, [Kubernetes testing](../build/kubernetes-testing.md#the-drill)) checks that a stream held on an old pod gets the drain `retry:`. It opens `/observability/events` with the session cookie of an account it first makes an operator: `grant-role.ts <id> operator platform` runs against Mongo through `kubectl port-forward pod/mongo-0`, because sign-up only makes a customer. `kubectl port-forward pod/A` pins the stream to one pod. The rig needs no Mailpit: sign-up works with an SMTP host and no broker, since the mail falls back inline.

## Its platform rules

The module's rules are platform rules, a rule with `scope: platform`: the `ObservabilityDisplay` permission set bundles `read:ObservabilitySnapshot`. See [The authorization model](../understand/authorization-model.md).

## Its AsyncAPI server and its mutation cost

It serves the `sseLocal` AsyncAPI server (the SSE stream, public bundle). It is the cheapest module a mutation sweep measured: 49m35s for 421 mutants on 2026-10-22, which is the one real number for the mutate scope. 40% of its mutants were `NoCoverage`, which is why the ratchet's `break` threshold is `null` ([Mutation testing sweeps](../build/mutation-testing-sweeps.md), [Mutation testing ratchet](../build/mutation-testing-ratchet.md), [Running mutation tests](../build/mutation-testing-running.md)).

## Its rows in the shared pages

### Real-time

Rows of [Real-time](../understand/defences/real-time.md): the one stream is `GET /observability/events` (`read:ObservabilitySnapshot` only).

| Attack                         | How it works                                               | This boilerplate                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------ | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unauthenticated upgrade        | the handshake skips the middleware chain                   | `requirePermissionViaCookie(key)` (each stream's own key) verifies the session cookie (`__Host-session`, in both session modes) the way `POST /account/refresh` does, after refusing a foreign `Origin` — signature AND presence on the user document, so a revoked token is rejected — `kernel/middlewares/authorizations.ts#requirePermissionViaCookie`                                                                                                                                                                                                       |
| Broadcast leakage              | room or topic scoping errors fan a message too widely      | The observability stream carries PROCESS metrics only: request volumes, error rates, latency, uptime, heap — no user data — `modules/observability/services/stream.ts`.                                                                                                                                                                                                                                                                                                                                                                                         |
| Message injection              | the server trusts message payloads with no per-type schema | One-way by construction: the server writes, the client never sends — `stream.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Message flood                  | DoS through the socket, with no per-connection limit       | Same answer for inbound. Outbound volume is bounded by the metrics sampling interval, not by the client. The number of held streams is capped per account and per process (`NODE_SSE_MAX_STREAMS_PER_USER`, `NODE_SSE_MAX_STREAMS`): the extra open answers 429 or 503 with `Retry-After`.                                                                                                                                                                                                                                                                      |
| Stale connection authorization | rights revoked, but the socket lives on                    | Re-checked every 30 seconds by `stillHoldsRuleViaCookie` in `kernel/middlewares/authorizations.ts`; the stream closes on the first failed check. The check follows the session's family, not the cookie that opened the stream, so a refresh rotation keeps the stream open and a logout closes it. The recheck timer lives once, in `infrastructure/http/sse.ts#openSseStream`. Same verdict as connecting — `kernel/middlewares/authorizations.ts#stillHoldsRuleViaCookie`, called from `modules/observability/services/stream.ts#streamObservabilityMetrics` |

### Tool map

The monitoring tools of [Tool map](../understand/tool-map.md) beyond what every tier ships:

| Area          | Tool                                                                 | What it is                                                                                                                     |
| ------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Observability | **[Observability Reference](../operate/observability-reference.md)** | Full picture of logs, metrics, traces, and dashboards as one system — start here.                                              |
| Observability | **[Winston & Audit Logs](../operate/winston.md)**                    | Structured request/app logs to Loki, and the audit trail — logged for compliance, stored in Mongo for the admin endpoint.      |
| Observability | **[Prometheus](../operate/prometheus.md)**                           | Numeric time-series: request rates, latency histograms, business counters, alert rules.                                        |
| Observability | **[Gatus](../operate/gatus.md)**                                     | The off-host heartbeat: raises the alarm when Alertmanager's `Watchdog` pings stop, and checks `/livez` and TLS from outside.  |
| Observability | **[Tempo](../operate/tempo.md)**                                     | Stores and queries distributed traces; correlates with Loki logs via shared `trace_id`.                                        |
| Observability | **[Loki](../operate/loki.md)**                                       | Stores and queries log streams; links forward to Tempo traces via injected `trace_id`.                                         |
| Observability | **[Grafana](../operate/grafana.md)**                                 | Dashboard UI reading Prometheus, Tempo, and Loki in one place — the normal entry point for all observability work.             |
| Observability | **[Frontend Observability](../operate/frontend-observability.md)**   | How the paired frontend reuses this stack (Faro + Alloy, Umami) instead of Sentry/PostHog cloud — plus the heavy upgrade path. |

### Modules and tiers

In [Modules and tiers](../understand/modules-tiers.md) this is the row it owns:

- Prometheus scrape guard — `src/modules/observability/metrics-scraper.ts` — guards one module's own route, not shared — see [observability](../modules/observability.md)

## Read next

- [`audit-logs`](./audit-logs.md) — the collection behind the audit route
- [The Observability Layer](../understand/observability-layer.md) — what is measured and where
- [Observability Reference](../operate/observability-reference.md) — every metric and its meaning
- [Observability Endpoints](../reference/observability.md) — the contract for these routes
- [AsyncAPI Workflow](../build/asyncapi-workflow.md) — the SSE stream's contract
