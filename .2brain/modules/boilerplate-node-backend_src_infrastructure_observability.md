---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/observability/
files: 20
updated: 2026-12-24T23:49:05.308960+00:00
---

# src/infrastructure/observability/

## Purpose

This module holds the service's observability and audit code. It has five parts: Prometheus metrics, OpenTelemetry tracing helpers, a trace-identity helper, the audit trail, and a product-analytics port with swappable providers. Metrics are cheap aggregates for dashboards and alerts. Audit rows record who did what to which resource. Analytics is kept separate from both.

## Key parts

- **Metrics registry and config**
  - `metrics-registry.ts` owns the shared prom-client registry and the process-wide metrics: default runtime collectors, uptime, V8 heap ceiling, and the last-run/last-success outcome of each crontab job.
  - `metric-config.ts` turns generated metric data entries (from `shared/rules/metrics.yaml`) into prom-client constructor options, including the readonly-to-mutable `buckets` bridge. It never touches a registry.
- **Per-domain metrics**
  - `metrics-http.ts`: request counter, duration histogram, error counter, in-flight gauge.
  - `metrics-cache.ts`: cache failure and hit/miss counters.
  - `metrics-database.ts`: counter for queries killed at `maxTimeMS`, so the 5xx alert can tell "slow" from "down".
  - `metrics-outbox.ts`: relay counters and a pending-events gauge.
  - `metrics-queue.ts`: dead-letter counter and held-job gauges.
  - `metrics-rate-limit.ts`: rate-limit counters.
  - `metrics-process.ts`: counter for unhandled promise rejections that the app survives.
  - Each registers on the shared `metricsRegistry`.
- **Audit trail**
  - `audit.ts` defines the audit record. Entries go to a dedicated always-on `auditLogger`, and a persistence sink can optionally be plugged in.
  - `audit-changes.ts` builds the field-level diff for `*.updated` rows. Each audited field is assigned to one of two lists so the append-only audit collection holds no personal data. A field in neither list is not audited.
  - `forbidden.ts` writes `security.forbidden` rows for refusals a service makes on its own authority, which the guard cannot see.
  - `security-events.ts` pairs each attack-naming `security.*` audit action with a Prometheus counter. Both are emitted together so their counts agree.
- **Tracing**
  - `tracer.ts` is a thin wrapper over `@opentelemetry/api` for custom spans. It is a no-op when no SDK is registered.
  - `span-context.ts` exposes the active trace and span IDs so logs, audit rows and analytics events can be correlated.
- **Product analytics** (`analytics/`)
  - `index.ts` defines the `AnalyticsProvider` port, the event types, the provider registry, the consent gate, and the helpers call sites use.
  - `NODE_ANALYTICS_PROVIDER` selects the provider:
    - `umami.ts` is the default. It posts server-side events to `/api/send` on a self-hosted Umami with plain `fetch`.
    - `posthog.ts` suits identity-based funnels and supports erasing a person's data.
    - `none.ts` is an explicit no-op.
  - `config.ts` declares the analytics settings: active provider, consent gating, and per-provider endpoints and credentials.

## How it connects

- `src/infrastructure/adapters/logger.ts` imports `span-context.ts`. That file therefore uses only relative imports and the OTel API, because it also sits on jest `globalSetup`'s import chain.
- `config.ts` is built with the shared config framework, which fits the dependency on `src/infrastructure/config/`.
- The dependency graph also links this module to `src/infrastructure/http/`, `persistence/`, `runtime/`, `src/kernel/`, `src/modules/notes/`, `src/app/` and the repository root. The documentation doesn't spell out how each link works. The metric and audit definitions are what the HTTP, persistence, runtime and queue layers would call, but the evidence here doesn't confirm that.
- `metrics-outbox.ts` points to `docs/understand/outbox.md#operating-it`. Metric definitions are generated from `shared/rules/metrics.yaml`.

## Where to start

- `metrics-registry.ts`: it holds the shared registry that every `metrics-*.ts` file registers on.
- `audit.ts`: it defines the audit model that `audit-changes.ts`, `forbidden.ts` and `security-events.ts` build on.
- For analytics, read `analytics/index.ts`.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_observability["src/infrastructure/observability/"]
    m_scripts_docs["scripts/docs/<br/>19 files"]
    m_src["src/<br/>21 files"]
    m_src_app["src/app/<br/>16 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>19 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes["src/modules/notes/<br/>53 files"]
    m_src_infrastructure_observability --- m_scripts_docs
    m_src_infrastructure_observability --- m_src
    m_src_infrastructure_observability --- m_src_app
    m_src_infrastructure_observability --- m_src_infrastructure_adapters
    m_src_infrastructure_observability --- m_src_infrastructure_config
    m_src_infrastructure_observability --- m_src_infrastructure_http
    m_src_infrastructure_observability --- m_src_infrastructure_persistence
    m_src_infrastructure_observability --- m_src_infrastructure_runtime
    m_src_infrastructure_observability --- m_src_kernel
    m_src_infrastructure_observability --- m_src_modules_notes
    style m_src_infrastructure_observability stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]]

## Files
- `src/infrastructure/observability/analytics/index.ts` — Defines the product-analytics port (`AnalyticsProvider`), the event/payload types, and a registry of the implementations behind it. Product analytics is distinct from metrics and tracing. The `NODE_ANALYTICS_PROVIDER` env var selects the implementation: `umami` (default), `posthog`, or `none`. The file also holds the consent gate and the helpers that call sites use to emit events.
- `src/infrastructure/observability/analytics/none.ts` — The no-op analytics provider. Selected with `NODE_ANALYTICS_PROVIDER=none`, it makes "collects nothing" an explicit choice rather than a side effect of blank credentials. The other two providers warn when selected but unconfigured, because that state is almost always an accident. This one stays silent because nothing is misconfigured.
- `src/infrastructure/observability/analytics/posthog.ts` — PostHog implementation of the analytics provider port. It is the alternative to the default `umami`, chosen when identity-shaped funnels are needed (PostHog stitches a user's timeline by `distinct_id`). It is selected with `NODE_ANALYTICS_PROVIDER=posthog` and requires `NODE_POSTHOG_API_KEY` and `NODE_POSTHOG_HOST`. It also supports erasing a person's data.
- `src/infrastructure/observability/analytics/umami.ts` — Default analytics provider that sends server-side events to a self-hosted Umami instance. It posts the same payload the browser tracking script sends to `/api/send`, so backend and frontend events for a shared funnel land in the same Umami database. No server SDK is needed, only an HTTP `fetch`.
- `src/infrastructure/observability/audit-changes.ts` — Builds the field-level diff stored in the `metadata` of an `*.updated` audit row. It is pure: it compares a stored record with the change-set about to be applied and records nothing about who or when. Because the audit collection is append-only and never scrubbed on erasure, each audited field is assigned to one of two lists, which keeps personal data out of the audit trail. A field in neither list is not audited at all.
- `src/infrastructure/observability/audit.ts` — Defines the audit trail: the "who did what to which resource, and did it work" record. It is kept separate from application logging. Entries go to a dedicated always-on `auditLogger` with a stable, machine-readable field set. A persistence sink can optionally be plugged in so entries can be queried back later.
- `src/infrastructure/observability/config.ts` — Declares the product analytics configuration: which analytics provider is active, whether user consent gates it, and the endpoint/credential settings for each supported provider (Umami and PostHog). It is a pure declaration built with the shared config framework.
- `src/infrastructure/observability/forbidden.ts` — Provides a single helper that writes the `security.forbidden` audit row for refusals a service makes on its own authority. These are cases where the caller held the route's rule but lacked a rule needed for a field, step, or target. The guard already audits a missing route rule, so this covers refusals the guard cannot see and keeps them from being silent 403s.
- `src/infrastructure/observability/metric-config.ts` — Converts a metric's data entry (defined in `shared/rules/metrics.yaml` and generated into a TypeScript data module) into the options object a prom-client constructor accepts. Because the generated data is `as const` (readonly arrays), the file also bridges the readonly-vs-mutable gap for histogram `buckets`. It never touches a registry; registration (`registers`, `collect`) stays at the call site.
- `src/infrastructure/observability/metrics-cache.ts` — Defines the Prometheus counters for the cache layer and registers them on the shared metrics registry. It exists because a log line is not alertable. The counters make cache failures and hit/miss behavior visible to monitoring.
- `src/infrastructure/observability/metrics-database.ts` — Defines the Prometheus metrics for the database layer. It currently holds a single counter for queries that mongod killed at their `maxTimeMS` limit. Such a timeout is returned as a 503, the same as an outage, so this separate series lets the 5xx alert tell "slow" from "down".
- `src/infrastructure/observability/metrics-http.ts` — Defines and records the Prometheus HTTP request metrics: a request counter, a duration histogram, an error counter, and an in-flight gauge. Metrics are cheap, always-on aggregates for dashboards and alerts, as opposed to per-request traces. This file only defines and records the metrics. The registry and default collectors live in `metrics-registry.ts`.
- `src/infrastructure/observability/metrics-outbox.ts` — Defines the Prometheus metrics for the transactional outbox: three counters for relay activity and one gauge for the number of events still waiting to be published. Counters are used because the relay can report them from whatever process it runs in without a database round trip. See `docs/understand/outbox.md#operating-it`.
- `src/infrastructure/observability/metrics-process.ts` — Defines process-level Prometheus metrics. Currently this is a single counter for unhandled promise rejections. The application deliberately survives such rejections (see `handleUnhandledRejection`), so the counter keeps those survived failures visible. The counter registers on the shared metrics registry.
- `src/infrastructure/observability/metrics-queue.ts` — Defines the Prometheus metrics for the job queue: a counter for jobs parked in a dead-letter queue, and two gauges over the durable fallback ("held jobs") queue. Together they make parked or stuck jobs visible. Otherwise they would show up only in a log line, or not at all, because held jobs have no TTL. All metrics register against the shared `metricsRegistry`.
- `src/infrastructure/observability/metrics-rate-limit.ts` — Defines the Prometheus counters for rate limiting. A log line is not alertable: an outage is logged once, but how many requests were served from the fallback or refused is a number. The counters are registered against the shared `metricsRegistry`, following the convention that each module has its own `metrics.ts`.
- `src/infrastructure/observability/metrics-registry.ts` — Owns the shared prom-client registry and the process-wide metrics that describe the process itself rather than any one domain: default runtime collectors, uptime, V8 heap ceiling, and the last-run/last-success outcome of each crontab job. It is split out of `metrics-http.ts` so that modules' `metrics.ts` files register onto the registry from a neutrally named file.
- `src/infrastructure/observability/security-events.ts` — Pairs each `security.*` audit action that names an attack with a Prometheus counter. The audit entry is the evidence and the counter is what an alert rate rule can watch. Both are emitted together so they can't disagree on counts.
- `src/infrastructure/observability/span-context.ts` — Exposes the identity (trace ID and span ID) of the currently active OpenTelemetry span, so anything that writes data can stamp the same trace ID onto it. This is what lets logs, audit rows and analytics events be correlated across signals. The file deliberately uses relative imports and depends only on the OTel API, because `src/infrastructure/adapters/logger.ts` imports it and it sits on jest `globalSetup`'s own import chain.
- `src/infrastructure/observability/tracer.ts` — A thin wrapper around the OpenTelemetry API (`@opentelemetry/api`) for creating custom spans anywhere in the service. It depends only on the interface package, not the SDK. If no SDK is registered, every call is a no-op, so tests run without booting OpenTelemetry.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
