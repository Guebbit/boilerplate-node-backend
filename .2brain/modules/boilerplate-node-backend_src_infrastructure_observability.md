---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/observability/
files: 20
updated: 2026-12-29T06:49:16.752551+00:00
---

# src/infrastructure/observability/

## Purpose

This module is the bottom-layer home for everything the app emits to observe itself. It covers Prometheus metrics, OpenTelemetry span helpers, the append-only audit trail, and a swappable product-analytics port. Because `infrastructure` sits at the bottom of the dependency graph, it can't import modules or the kernel. It defines ports, vocabularies and metric objects that higher layers use.

## Key parts

- **Metrics registry and helpers**
  - `metrics-registry.ts` owns the shared prom-client registry. It also holds the process-wide metrics: default Node.js collectors, uptime, V8 heap ceiling, and crontab job success/run/stale gauges.
  - `metric-config.ts` turns generated metric data (from `shared/rules/metrics.yaml`) into prom-client constructor options. It also bridges the readonly `buckets` arrays.
- **Domain metric files**
  - `metrics-http.ts` has the request counter, duration histogram, error counter and in-flight gauge.
  - `metrics-cache.ts`, `metrics-database.ts` (queries stopped at their time limit), `metrics-outbox.ts`, `metrics-process.ts` (unhandled rejections), `metrics-queue.ts` (dead-letter and held jobs) and `metrics-rate-limit.ts` each define the counters or gauges for one concern. All register on the shared registry. They exist so conditions that would otherwise only show up as a log line become alertable.
- **Audit trail**
  - `audit.ts` defines the audit emitter, its vocabulary (actions, roles, outcomes, levels) and a persistence port. Entries go to a dedicated always-on `auditLogger`.
  - `audit-changes.ts` is a pure field-level diff for `*.updated` rows. It uses two lists to decide whether a field's values or only its name may be recorded, because the audit collection is never scrubbed on erasure.
  - `forbidden.ts` writes the `security.forbidden` row for refusals made inside a service, which the route guard can't see.
  - `security-events.ts` pairs attack-related `security.*` audit actions with Prometheus counters. The two are emitted together so their counts agree.
- **Tracing**
  - `tracer.ts` is a thin wrapper over `@opentelemetry/api` for custom spans. It is a no-op when no SDK is registered, and it keeps error data on spans safe outside development and test.
  - `span-context.ts` exposes the active trace and span IDs, so logs, audit rows and analytics events can be correlated. It uses relative imports and only the OTel API, because the logger and jest `globalSetup` import it.
- **Product analytics** (`analytics/`, `config.ts`)
  - `analytics/index.ts` defines the `AnalyticsProvider` port, the event types, the provider registry and the consent gate every event passes through.
  - The providers are `umami.ts` (default, server-side events over HTTP to `/api/send`), `posthog.ts` (identity-shaped funnels) and `none.ts` (an explicit "collect nothing"). `NODE_ANALYTICS_PROVIDER` selects one.
  - `config.ts` declares the analytics environment fields: provider, consent gating, and the endpoint and credentials for each provider.

## How it connects

The documented purposes support only these relationships.

- `src/infrastructure/adapters/logger.ts` imports `span-context.ts`, so log lines can carry the trace ID.
- `src/infrastructure/config/` is where the `defineConfig` declaration in `config.ts` fits.
- The audit persistence port lives here, and implementations are supplied from outside. The `audit-logs` module is the natural consumer, but the evidence doesn't say so explicitly.
- Domain modules' own `metrics.ts` files register onto `metrics-registry.ts`.
- `src/modules/observability/` reads the counters back into JSON for the overview endpoint. That read-back is deliberately not in this module.
- `scripts/` and `scripts/docs/` link here in the dependency graph. The docs refer to `docs/understand/outbox.md#operating-it` and to `shared/rules/metrics.yaml`.
- Other listed modules (`access`, `account`, `api-keys`, `notes`, `users`, `webhooks` and so on) are connected in the graph. This page doesn't claim anything more specific about them.

## Where to start

- `audit.ts` shows the vocabulary and the port that the audit helpers (`audit-changes.ts`, `forbidden.ts`, `security-events.ts`) build on.
- `metrics-registry.ts` is the shared registry every `metrics-*.ts` file registers onto. Read it with `metrics-http.ts` as a typical example.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_observability["src/infrastructure/observability/"]
    m_scripts["scripts/<br/>77 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_access["src/modules/access/<br/>18 files"]
    m_src_modules_account["src/modules/account/<br/>70 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>38 files"]
    m_src_modules_account_session["src/modules/account/session/<br/>20 files"]
    m_src_modules_api_keys["src/modules/api-keys/<br/>24 files"]
    m_src_modules_audit_logs["src/modules/audit-logs/<br/>17 files"]
    m_src_infrastructure_observability --- m_scripts
    m_src_infrastructure_observability --- m_scripts_docs
    m_src_infrastructure_observability --- m_src_app
    m_src_infrastructure_observability --- m_src_infrastructure
    m_src_infrastructure_observability --- m_src_infrastructure_adapters
    m_src_infrastructure_observability --- m_src_infrastructure_config
    m_src_infrastructure_observability --- m_src_infrastructure_http
    m_src_infrastructure_observability --- m_src_infrastructure_persistence
    m_src_infrastructure_observability --- m_src_kernel
    m_src_infrastructure_observability --- m_src_modules_access
    m_src_infrastructure_observability --- m_src_modules_account
    m_src_infrastructure_observability --- m_src_modules_account_services
    m_src_infrastructure_observability --- m_src_modules_account_session
    m_src_infrastructure_observability --- m_src_modules_api_keys
    m_src_infrastructure_observability --- m_src_modules_audit_logs
    style m_src_infrastructure_observability stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_access|src/modules/access/]] · [[boilerplate-node-backend_src_modules_account|src/modules/account/]] · [[boilerplate-node-backend_src_modules_account_services|src/modules/account/services/]] · [[boilerplate-node-backend_src_modules_account_session|src/modules/account/session/]] · [[boilerplate-node-backend_src_modules_api-keys|src/modules/api-keys/]] · … and 8 more

## Files
- `src/infrastructure/observability/analytics/index.ts` — Defines the product-analytics port (`AnalyticsProvider`), the event/payload types, and the registry that picks an implementation. It is separate from metrics and tracing: it answers product questions, not operational ones. The provider is chosen at deploy time by `NODE_ANALYTICS_PROVIDER` (default `umami`; `posthog`; `none` to collect nothing). It also hosts the consent gate every event passes through.
- `src/infrastructure/observability/analytics/none.ts` — The no-op analytics provider. Selected with `NODE_ANALYTICS_PROVIDER=none`, it makes "collects nothing" an explicit choice rather than a side effect of blank credentials. The other two providers warn when selected but unconfigured, because that state is almost always an accident. This one stays silent because nothing is misconfigured.
- `src/infrastructure/observability/analytics/posthog.ts` — PostHog implementation of the `AnalyticsProvider` port. It is the alternative to the default `umami` provider, for identity-shaped funnels, because PostHog stitches a user's timeline by `distinct_id`. It is selected with `NODE_ANALYTICS_PROVIDER=posthog` and needs `NODE_POSTHOG_API_KEY` and `NODE_POSTHOG_HOST`. The hosted dependency is why it isn't the default.
- `src/infrastructure/observability/analytics/umami.ts` — Umami implementation of the analytics provider port, and the default provider. It sends server-side events to the self-hosted Umami instance over plain HTTP, using the same `/api/send` payload the browser tracking script posts. Backend events then land in the same database as the paired frontend's funnels, with no server SDK.
- `src/infrastructure/observability/audit-changes.ts` — Builds the field-level diff stored in the `metadata` of an `*.updated` audit row. It is pure: it compares a stored record with the change-set about to be applied and knows nothing about who made the change or when. Because the audit collection is append-only and never scrubbed on erasure, each audited field is placed in one of two lists, which decides whether its values or only its name may be recorded.
- `src/infrastructure/observability/audit.ts` — Defines the audit trail emitter: the "who did what to which resource, and did it work" record. It is kept separate from application logging. Entries go to a dedicated always-on `auditLogger` with a stable, machine-readable field set. The file also defines the vocabulary (actions, roles, outcomes, levels) and a persistence port. `infrastructure` sits at the bottom of the dependency graph, so it can't import modules or the kernel.
- `src/infrastructure/observability/config.ts` — Declares the product-analytics configuration: which analytics provider is active, whether user consent gates it, and the endpoint and credentials for each supported provider (Umami and PostHog). It is a single `defineConfig` declaration of environment-variable fields.
- `src/infrastructure/observability/forbidden.ts` — Provides a single helper that writes the audit row for a refusal a service made on its own authority. This covers cases where the caller held the route's rule but lacked the one a field, step or target needed. The guard already audits a missing route rule. This helper emits the same `security.forbidden` row for refusals the guard can't see, so none of them is a silent 403.
- `src/infrastructure/observability/metric-config.ts` — Converts a metric's data entry (defined in `shared/rules/metrics.yaml` and generated into a TypeScript data module) into the options object a prom-client constructor accepts. Because the generated data is `as const` (readonly arrays), the file also bridges the readonly-vs-mutable gap for histogram `buckets`. It never touches a registry; registration (`registers`, `collect`) stays at the call site.
- `src/infrastructure/observability/metrics-cache.ts` — Defines the Prometheus counters for the cache layer and registers them on the shared metrics registry. It exists because a log line is not alertable: silent cache failures and hit/miss behavior need to be visible as metrics.
- `src/infrastructure/observability/metrics-database.ts` — Defines the Prometheus metrics for the database layer. It currently holds a single counter for queries that mongod stopped at their time limit. Such a query surfaces as a 503, the same as an outage. Without its own series, the 5xx alert cannot tell "slow" from "down".
- `src/infrastructure/observability/metrics-http.ts` — Defines and records the Prometheus HTTP request metrics: a request counter, a duration histogram, an error counter and an in-flight gauge. These are always-on aggregates for dashboards and alerts, as opposed to per-request traces. The file only defines and records the metrics. The registry and `getPrometheusMetrics` live in `metrics-registry.ts`. The read-back that turns the counters into JSON for the overview endpoint lives in the observability module.
- `src/infrastructure/observability/metrics-outbox.ts` — Defines the Prometheus metrics for the transactional outbox: three counters the relay increments (published, retried, dead) and a gauge for how many events are still pending. Counters are used because the relay, in whichever process runs it, can report them without a database round trip. The module header points to `docs/understand/outbox.md#operating-it` for operational detail.
- `src/infrastructure/observability/metrics-process.ts` — Defines process-level Prometheus metrics. It currently holds a single counter for unhandled promise rejections. The rejection is deliberately survived (per `handleUnhandledRejection`), so without a counter the failure would go unnoticed. The counter registers against the shared metrics registry.
- `src/infrastructure/observability/metrics-queue.ts` — Defines the Prometheus metrics for the job queue: a counter for jobs parked in a dead-letter queue, and two gauges over the durable fallback ("held jobs") queue. They make otherwise invisible conditions alertable: a parked job is otherwise seen only in a log line, and a held job has no TTL, so only an alert reveals that nothing is draining it. All metrics register on the shared `metricsRegistry`.
- `src/infrastructure/observability/metrics-rate-limit.ts` — Defines the two Prometheus counters for rate limiting. A log line is not alertable: an outage is logged once, but how many requests were served from the fallback or refused is a number. Both counters register against the shared `metricsRegistry`, like each module's own `metrics.ts`.
- `src/infrastructure/observability/metrics-registry.ts` — Owns the shared prom-client registry and the process-wide metrics that describe the registry itself rather than any one domain: default Node.js collectors, process uptime, the V8 heap ceiling, and each crontab job's last-success/last-run outcome and stale threshold. It is split from `metrics-http.ts` so that domain modules' `metrics.ts` files register onto the registry without importing an HTTP-named file.
- `src/infrastructure/observability/security-events.ts` — Pairs each `security.*` audit action that names an attack with a Prometheus counter. The audit entry is the evidence, and the counter is what an alert rate rule can watch. Both are emitted together so they can't disagree on counts.
- `src/infrastructure/observability/span-context.ts` — Exposes the identity (trace ID and span ID) of the currently active OpenTelemetry span, so anything that writes data can stamp the same trace ID onto it. This is what lets logs, audit rows and analytics events be correlated across signals. The file deliberately uses relative imports and depends only on the OTel API, because `src/infrastructure/adapters/logger.ts` imports it and it sits on jest `globalSetup`'s own import chain.
- `src/infrastructure/observability/tracer.ts` — A thin wrapper around the OpenTelemetry API (`@opentelemetry/api`) for creating custom spans anywhere in the codebase. It depends only on the API package, not the SDK, so with no SDK registered every call is a no-op and tests run without booting OpenTelemetry. It also keeps error data on spans safe outside development and test.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
