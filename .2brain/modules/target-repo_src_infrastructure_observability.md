---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/infrastructure/observability/
files: 20
updated: 2026-12-14T09:40:09.754083+00:00
---

# src/infrastructure/observability/

## Purpose

This module is the service's observability layer. It covers four things: Prometheus metrics, OpenTelemetry span helpers, the security/audit trail, and product analytics. Each signal is kept separate. Metrics are alertable aggregates, audit rows record who did what, and analytics is a pluggable, consent-gated port. Trace and span IDs are shared across the signals so that logs, audit rows and analytics events can be correlated.

## Key parts

- **Metrics registry and domain metrics**
  - `metrics-registry.ts` owns the shared prom-client registry. It also holds the process-wide metrics: default runtime collectors, uptime, V8 heap ceiling, and the last-run/last-success outcome of each crontab job.
  - `metrics-http.ts` defines and records HTTP request metrics: a request counter, a duration histogram, an error counter and an in-flight gauge.
  - `metrics-cache.ts`, `metrics-database.ts`, `metrics-outbox.ts`, `metrics-queue.ts`, `metrics-rate-limit.ts` and `metrics-process.ts` each define the counters or gauges for one domain and register them on the shared registry.
  - `metric-config.ts` turns generated metric definitions (from `shared/rules/metrics.yaml`) into prom-client constructor options. It handles the readonly-to-mutable `buckets` conversion and never touches a registry.
- **Audit trail**
  - `audit.ts` is the audit emitter. Entries go to an always-on `auditLogger`, and can optionally be persisted through a registered sink.
  - `audit-changes.ts` builds the pure field-level diff for `*.updated` rows. Each audited field is assigned to one of two lists so personal data stays out of the append-only audit collection. A field in neither list is not audited.
  - `forbidden.ts` writes the `security.forbidden` audit row for refusals a service makes on its own authority, which the guard cannot see.
  - `security-events.ts` pairs attack-naming `security.*` audit actions with Prometheus counters. Both are emitted from one function, so the log and the metric cannot disagree.
- **Tracing**
  - `tracer.ts` is a thin wrapper over `@opentelemetry/api` for custom spans. It is a no-op when no SDK is registered.
  - `span-context.ts` exposes the active trace ID and span ID. It uses only relative imports and the OTel API, because the logger and jest `globalSetup` import it.
- **Product analytics** (`analytics/`, configured by `config.ts`)
  - `analytics/index.ts` defines the `AnalyticsProvider` port, the event types, the provider registry and the consent gate every event passes through.
  - The providers are `umami.ts` (default, plain `fetch` to `/api/send`), `posthog.ts` (identity-shaped funnels, per-person erasure, bounded flush on shutdown) and `none.ts` (explicit no-op). The provider is selected with `NODE_ANALYTICS_PROVIDER`.
  - `config.ts` declares the provider, consent and credential settings using the shared config framework.

## How it connects

The dependency graph links this module to `src/infrastructure/adapters/`, `config/`, `http/`, `persistence/` and `runtime/`, and to `src/kernel/`, `src/modules/notes/`, `src/app/` and `scripts/docs/`. The graph does not say what each link is. The files themselves show only these relationships:

- `src/infrastructure/adapters/logger.ts` imports `span-context.ts`.
- `config.ts` uses the shared config framework, which is presumably the `src/infrastructure/config/` area.
- `metric-config.ts` consumes data generated from `shared/rules/metrics.yaml`.
- `metrics-outbox.ts` points to `docs/understand/outbox.md`.
- Several metrics files cover the cache, database, queue and rate-limit layers, plus crontab jobs and unhandled rejections. `metrics-database.ts` also separates mongod `maxTimeMS` timeouts from outages in 503 handling.
- `forbidden.ts` complements the route guard, which already audits a missing route rule.

## Where to start

- `metrics-registry.ts`, to see the shared registry that every `metrics-*.ts` file registers onto.
- `audit.ts`, then `analytics/index.ts`, to understand the audit and analytics ports and how emission is gated.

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
    m_src_modules_notes["src/modules/notes/<br/>52 files"]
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

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scripts_docs|scripts/docs/]] · [[target-repo_src|src/]] · [[target-repo_src_app|src/app/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_config|src/infrastructure/config/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[target-repo_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[target-repo_src_kernel|src/kernel/]] · [[target-repo_src_modules_notes|src/modules/notes/]]

## Files
- `src/infrastructure/observability/analytics/index.ts` — Defines the product analytics port (`AnalyticsProvider`), the event/payload types, and the registry of implementations behind it. Product analytics is distinct from metrics and tracing. The provider is chosen per deployment via `NODE_ANALYTICS_PROVIDER` (default `umami`; `posthog` or `none` are the alternatives). The file also holds the consent gate that every emitted event passes through.
- `src/infrastructure/observability/analytics/none.ts` — The no-op analytics provider. Selected with `NODE_ANALYTICS_PROVIDER=none`, it makes "collects nothing" an explicit choice rather than a side effect of blank credentials. The other two providers warn when selected but unconfigured, because that state is almost always an accident. This one stays silent because nothing is misconfigured.
- `src/infrastructure/observability/analytics/posthog.ts` — PostHog implementation of the `AnalyticsProvider` port, an alternative to the default `umami` provider. It is meant for identity-shaped funnels, since PostHog stitches a user's timeline by `distinct_id`. It is selected with `NODE_ANALYTICS_PROVIDER=posthog` and needs `NODE_POSTHOG_API_KEY` and `NODE_POSTHOG_HOST`. It also supports per-person erasure and a bounded flush on shutdown.
- `src/infrastructure/observability/analytics/umami.ts` — Default analytics provider that sends server-side events to a self-hosted Umami instance. It posts the same payload the browser tracking script sends to `/api/send`, so backend and frontend events for a shared funnel land in the same Umami database. No server SDK is needed, only an HTTP `fetch`.
- `src/infrastructure/observability/audit-changes.ts` — Builds the field-level diff stored in the `metadata` of an `*.updated` audit row. It is pure: it compares a stored record with the change-set about to be applied and records nothing about who or when. Because the audit collection is append-only and never scrubbed on erasure, each audited field is assigned to one of two lists, which keeps personal data out of the audit trail. A field in neither list is not audited at all.
- `src/infrastructure/observability/audit.ts` — Defines the audit trail emitter: the "who did what to which resource, and did it work" record. It is deliberately separate from application logging. Entries go to a dedicated always-on `auditLogger` with a stable, machine-readable field set, and can optionally be persisted through a registered sink.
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
- `src/infrastructure/observability/security-events.ts` — Pairs each `security.*` audit action that names an attack with a Prometheus counter. The audit entry is the evidence, while the counter is what an alert rate rule can watch. Both are emitted together from one function, so the log and the metric cannot disagree on the count.
- `src/infrastructure/observability/span-context.ts` — Exposes the identity (trace ID and span ID) of the currently active OpenTelemetry span, so anything that writes data can stamp the same trace ID onto it. This is what lets logs, audit rows and analytics events be correlated across signals. The file deliberately uses relative imports and depends only on the OTel API, because `src/infrastructure/adapters/logger.ts` imports it and it sits on jest `globalSetup`'s own import chain.
- `src/infrastructure/observability/tracer.ts` — A thin wrapper around the OpenTelemetry API (`@opentelemetry/api`) for creating custom spans anywhere in the service. It depends only on the interface package, not the SDK. If no SDK is registered, every call is a no-op, so tests run without booting OpenTelemetry.

---
[[target-repo_INDEX|← target-repo index]]
