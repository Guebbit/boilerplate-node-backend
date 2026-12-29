---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/observability/
files: 20
updated: 2026-12-29T05:32:52.235720+00:00
---

# src/infrastructure/observability/

## Purpose

This module is the service's observability layer. It covers four things: Prometheus metrics, OpenTelemetry tracing helpers, an append-only audit trail, and product analytics. It also holds the helpers that tie these signals together. A shared trace/span ID lets logs, audit rows and analytics events be correlated.

## Key parts

- **Metrics registry and conventions**
  - `metrics-registry.ts` owns the shared prom-client registry. It also holds the process-wide metrics: default Node.js/process collectors, uptime, V8 heap ceiling, and crontab job last-run, last-success and stale-threshold values.
  - `metric-config.ts` turns metric definitions (from `shared/rules/metrics.yaml`, generated into a TypeScript data module) into prom-client constructor options. It converts the readonly `buckets` arrays to mutable ones. It never touches a registry.
- **Per-domain metrics**
  - `metrics-http.ts`: request counter, duration histogram, error counter, in-flight gauge.
  - `metrics-cache.ts`: cache failure and hit/miss counters.
  - `metrics-database.ts`: counter for queries killed at `maxTimeMS`. It lets the 5xx alert tell "slow" from "down".
  - `metrics-outbox.ts`: relay counters and a gauge of events waiting to be published.
  - `metrics-queue.ts`: dead-letter counter and gauges over the held-jobs fallback queue.
  - `metrics-rate-limit.ts`: counters for rate-limit fallback and refusals.
  - `metrics-process.ts`: counter for survived unhandled promise rejections.
- **Audit trail**
  - `audit.ts` defines audit entries and a dedicated always-on `auditLogger`. It can take an optional persistence sink.
  - `audit-changes.ts` builds the field-level diff for `*.updated` rows. Each field goes on one of two lists, so personal data stays out of the append-only audit collection. A field on neither list is not audited.
  - `forbidden.ts` writes `security.forbidden` rows for refusals a service makes itself. The guard can't see these.
  - `security-events.ts` pairs attack-naming `security.*` audit actions with Prometheus counters. Both are emitted together.
- **Tracing**
  - `tracer.ts` wraps `@opentelemetry/api` to create custom spans. It is a no-op when no SDK is registered.
  - `span-context.ts` exposes the active trace ID and span ID. It uses relative imports and only the OTel API, because the logger and jest `globalSetup` import it.
- **Product analytics** (`analytics/`, `config.ts`)
  - `analytics/index.ts` defines the `AnalyticsProvider` port, the event types, the provider registry, the consent gate, and the emit helpers.
  - `NODE_ANALYTICS_PROVIDER` selects the provider:
    - `umami` (default) sends server-side events over HTTP to `/api/send`.
    - `posthog` is for identity-based funnels. It supports per-user erasure and a bounded flush on shutdown.
    - `none` is an explicit no-op.
  - `config.ts` declares the provider, consent and credential settings using the shared config framework.

## How it connects

The listed dependencies don't say which direction each link runs. These relationships come from the file descriptions:

- `src/infrastructure/adapters/logger.ts` imports `span-context.ts`. That is why the file is kept dependency-light.
- `config.ts` uses the shared config framework, which the `src/infrastructure/config/` neighbour suggests. Metric definitions come from `shared/rules/metrics.yaml` through generated data.
- The metrics files (HTTP, cache, database, outbox, queue, rate-limit) are named for the layers they measure. The HTTP, persistence and runtime neighbours are the likely callers. Those links aren't confirmed here.
- The audit and security-event helpers suit callers such as the notes services. The guard that audits missing route rules lives outside this module.
- The `metrics-http.ts` header says another module reads the counters back as JSON for the overview endpoint.

## Where to start

- `metrics-registry.ts`: the shared registry that every `metrics-*.ts` file registers on.
- `audit.ts`: the audit model. The rest of the audit files (`audit-changes.ts`, `forbidden.ts`, `security-events.ts`) build on it.
- `analytics/index.ts`: read this if you work on product analytics. It holds the port, the consent gate and the provider registry.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_observability["src/infrastructure/observability/"]
    m_scripts["scripts/<br/>22 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes["src/modules/notes/<br/>29 files"]
    m_src_modules_notes_services["src/modules/notes/services/<br/>7 files"]
    m_src_types["src/types/<br/>5 files"]
    m_src_infrastructure_observability --- m_scripts
    m_src_infrastructure_observability --- m_scripts_docs
    m_src_infrastructure_observability --- m_src_app
    m_src_infrastructure_observability --- m_src_infrastructure_adapters
    m_src_infrastructure_observability --- m_src_infrastructure_config
    m_src_infrastructure_observability --- m_src_infrastructure_http
    m_src_infrastructure_observability --- m_src_infrastructure_persistence
    m_src_infrastructure_observability --- m_src_infrastructure_runtime
    m_src_infrastructure_observability --- m_src_kernel
    m_src_infrastructure_observability --- m_src_modules_notes
    m_src_infrastructure_observability --- m_src_modules_notes_services
    m_src_infrastructure_observability --- m_src_types
    style m_src_infrastructure_observability stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]] · [[boilerplate-node-backend_src_modules_notes_services|src/modules/notes/services/]] · [[boilerplate-node-backend_src_types|src/types/]]

## Files
- `src/infrastructure/observability/analytics/index.ts` — Defines the product-analytics port (`AnalyticsProvider`), the event/payload types, and a registry of the implementations behind it. Product analytics is distinct from metrics and tracing. The `NODE_ANALYTICS_PROVIDER` env var selects the implementation: `umami` (default), `posthog`, or `none`. The file also holds the consent gate and the helpers that call sites use to emit events.
- `src/infrastructure/observability/analytics/none.ts` — The no-op analytics provider. Selected with `NODE_ANALYTICS_PROVIDER=none`, it makes "collects nothing" an explicit choice rather than a side effect of blank credentials. The other two providers warn when selected but unconfigured, because that state is almost always an accident. This one stays silent because nothing is misconfigured.
- `src/infrastructure/observability/analytics/posthog.ts` — PostHog implementation of the `AnalyticsProvider` port. It is the alternative to the default Umami provider, for identity-shaped funnels where events need stitching by `distinct_id`. It is selected with `NODE_ANALYTICS_PROVIDER=posthog` and needs `NODE_POSTHOG_API_KEY` and `NODE_POSTHOG_HOST`. It also handles per-user erasure and a bounded flush on shutdown.
- `src/infrastructure/observability/analytics/umami.ts` — Umami implementation of the analytics provider port, and the default provider. It sends server-side events to the self-hosted Umami instance over plain HTTP, using the same `/api/send` payload the browser tracking script posts. Backend events then land in the same database as the frontend funnels, with no server SDK.
- `src/infrastructure/observability/audit-changes.ts` — Builds the field-level diff stored in the `metadata` of an `*.updated` audit row. It is pure: it compares a stored record with the change-set about to be applied and records nothing about who or when. Because the audit collection is append-only and never scrubbed on erasure, each audited field is assigned to one of two lists, which keeps personal data out of the audit trail. A field in neither list is not audited at all.
- `src/infrastructure/observability/audit.ts` — Defines the audit trail: the "who did what to which resource, and did it work" record. It is kept separate from application logging. Entries go to a dedicated always-on `auditLogger` with a stable, machine-readable field set. A persistence sink can optionally be plugged in so entries can be queried back later.
- `src/infrastructure/observability/config.ts` — Declares the product analytics configuration: which analytics provider is active, whether user consent gates it, and the endpoint/credential settings for each supported provider (Umami and PostHog). It is a pure declaration built with the shared config framework.
- `src/infrastructure/observability/forbidden.ts` — Provides a single helper that writes the `security.forbidden` audit row for refusals a service makes on its own authority. These are cases where the caller held the route's rule but lacked a rule needed for a field, step, or target. The guard already audits a missing route rule, so this covers refusals the guard cannot see and keeps them from being silent 403s.
- `src/infrastructure/observability/metric-config.ts` — Converts a metric's data entry (defined in `shared/rules/metrics.yaml` and generated into a TypeScript data module) into the options object a prom-client constructor accepts. Because the generated data is `as const` (readonly arrays), the file also bridges the readonly-vs-mutable gap for histogram `buckets`. It never touches a registry; registration (`registers`, `collect`) stays at the call site.
- `src/infrastructure/observability/metrics-cache.ts` — Defines the Prometheus counters for the cache layer and registers them on the shared metrics registry. It exists because a log line is not alertable. The counters make cache failures and hit/miss behavior visible to monitoring.
- `src/infrastructure/observability/metrics-database.ts` — Defines the Prometheus metrics for the database layer. It currently holds a single counter for queries that mongod killed at their `maxTimeMS` limit. Such a timeout is returned as a 503, the same as an outage, so this separate series lets the 5xx alert tell "slow" from "down".
- `src/infrastructure/observability/metrics-http.ts` — Defines and records the Prometheus HTTP request metrics: a request counter, a duration histogram, an error counter, and an in-flight gauge. These are always-on aggregates for dashboards and alerts, as opposed to per-request traces. The file only defines and records the metrics. The registry and `getPrometheusMetrics` live in `metrics-registry.ts`, and the code that reads the counters back as JSON for the overview endpoint lives elsewhere.
- `src/infrastructure/observability/metrics-outbox.ts` — Defines the Prometheus metrics for the transactional outbox: three counters for relay activity and one gauge for the number of events still waiting to be published. Counters are used because the relay can report them from whatever process it runs in without a database round trip. See `docs/understand/outbox.md#operating-it`.
- `src/infrastructure/observability/metrics-process.ts` — Defines process-level Prometheus metrics. Currently this is a single counter for unhandled promise rejections. The application deliberately survives such rejections (see `handleUnhandledRejection`), so the counter keeps those survived failures visible. The counter registers on the shared metrics registry.
- `src/infrastructure/observability/metrics-queue.ts` — Defines the Prometheus metrics for the job queue: a counter for jobs parked in a dead-letter queue, and two gauges over the durable fallback ("held jobs") queue. Together they make parked or stuck jobs visible. Otherwise they would show up only in a log line, or not at all, because held jobs have no TTL. All metrics register against the shared `metricsRegistry`.
- `src/infrastructure/observability/metrics-rate-limit.ts` — Defines the Prometheus counters for rate limiting. A log line is not alertable: an outage is logged once, but how many requests were served from the fallback or refused is a number. The counters are registered against the shared `metricsRegistry`, following the convention that each module has its own `metrics.ts`.
- `src/infrastructure/observability/metrics-registry.ts` — Owns the shared prom-client registry and the process-wide metrics that describe the registry itself rather than any one domain. These are the default Node.js/process collectors, uptime, the V8 heap ceiling, and each crontab job's last-run, last-success and stale-threshold values. It was split out of `metrics-http.ts` so that each module's `metrics.ts` registers onto the registry without importing a file named for HTTP.
- `src/infrastructure/observability/security-events.ts` — Pairs each `security.*` audit action that names an attack with a Prometheus counter. The audit entry is the evidence and the counter is what an alert rate rule can watch. Both are emitted together so they can't disagree on counts.
- `src/infrastructure/observability/span-context.ts` — Exposes the identity (trace ID and span ID) of the currently active OpenTelemetry span, so anything that writes data can stamp the same trace ID onto it. This is what lets logs, audit rows and analytics events be correlated across signals. The file deliberately uses relative imports and depends only on the OTel API, because `src/infrastructure/adapters/logger.ts` imports it and it sits on jest `globalSetup`'s own import chain.
- `src/infrastructure/observability/tracer.ts` — A thin wrapper around the OpenTelemetry API (`@opentelemetry/api`) for creating custom spans anywhere in the service. It depends only on the interface package, not the SDK. If no SDK is registered, every call is a no-op, so tests run without booting OpenTelemetry.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
